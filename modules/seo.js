// NAVA SEO Studio — bounded, authenticated on-page audit. No database or paid API.
import { json, safeNaviText } from "./shared.js";
import { ALLOWED_ORIGIN } from "./config.js";
import { authorizeNaviRequest } from "./navi-auth.js";

const MAX_HTML_BYTES = 900_000;
const MAX_SITEMAP_BYTES = 500_000;
const FETCH_TIMEOUT_MS = 9000;
const DISCOVERY_TIMEOUT_MS = 3500;
const MAX_REDIRECTS = 3;
const MAX_SITEMAP_FILES = 8;
const MAX_DISCOVERED_URLS = 1000;
const MAX_AUDIT_PAGES = 40;
const CRAWL_CONCURRENCY = 8;

function fail(message, status, corsOrigin) {
  return json({ success: false, error: message }, status, corsOrigin);
}

function isBlockedHost(host) {
  const value = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (!value || value === "localhost" || value.endsWith(".localhost") ||
      value.endsWith(".local") || value.endsWith(".internal") ||
      value === "metadata.google.internal") return true;
  if (value.includes(":")) return true; // IPv6 literals are not accepted.
  const parts = value.split(".");
  if (parts.length === 4 && parts.every(part => /^\d{1,3}$/.test(part))) {
    const n = parts.map(Number);
    if (n.some(part => part > 255) || n[0] === 0 || n[0] === 10 ||
        n[0] === 127 || n[0] >= 224 ||
        (n[0] === 169 && n[1] === 254) ||
        (n[0] === 172 && n[1] >= 16 && n[1] <= 31) ||
        (n[0] === 192 && n[1] === 168)) return true;
  }
  return false;
}

function normalizePublicUrl(input) {
  let url;
  try { url = new URL(input); } catch { return null; }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      isBlockedHost(url.hostname) || (url.port && !["80", "443"].includes(url.port))) return null;
  url.hash = "";
  return url;
}

async function readBounded(response, maxBytes = MAX_HTML_BYTES) {
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new Error("PAGE_TOO_LARGE");
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("PAGE_TOO_LARGE");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function decodeEntities(value) {
  return String(value || "")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(0x10ffff, Number(n))))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16))));
}

function cleanMarkup(value) {
  return decodeEntities(String(value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
}

function isLikelyPageUrl(url) {
  return !url.search && !/\.(?:avif|bmp|css|csv|docx?|eot|gif|ico|jpe?g|js|json|map|mp[34]|pdf|png|pptx?|rar|svg|txt|webp|woff2?|xlsx?|xml|zip)$/i.test(url.pathname);
}

function metaContent(html, name) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const key = tag.match(/\b(?:name|property)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    if (key === name.toLowerCase()) return cleanMarkup(tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1] || "");
  }
  return "";
}

function removeHtmlElements(source, shouldRemove) {
  const input = String(source || "");
  const openingTags = /<([a-z][a-z0-9:-]*)\b([^>]*)>/gi;
  const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
  let output = "";
  let cursor = 0;
  let match;
  while ((match = openingTags.exec(input))) {
    const tagName = match[1].toLowerCase();
    const attributes = match[2] || "";
    if (!shouldRemove(tagName, attributes)) continue;
    if (voidTags.has(tagName) || /\/\s*$/.test(attributes)) {
      output += input.slice(cursor, match.index) + " ";
      cursor = openingTags.lastIndex;
      openingTags.lastIndex = cursor;
      continue;
    }
    const tokenPattern = new RegExp("<\\/?"+tagName+"\\b[^>]*>", "gi");
    tokenPattern.lastIndex = openingTags.lastIndex;
    let depth = 1;
    let token;
    let end = -1;
    while ((token = tokenPattern.exec(input))) {
      if (/^<\//.test(token[0])) depth -= 1;
      else if (!/\/\s*>$/.test(token[0])) depth += 1;
      if (depth === 0) {
        end = tokenPattern.lastIndex;
        break;
      }
    }
    if (end < 0) continue;
    output += input.slice(cursor, match.index) + " ";
    cursor = end;
    openingTags.lastIndex = end;
  }
  return output + input.slice(cursor);
}

function extractVisibleContentMarkup(html) {
  let visible = removeHtmlElements(html, (tagName, attributes) =>
    ["script", "style", "template", "noscript", "svg"].includes(tagName)
  );
  visible = removeHtmlElements(visible, (tagName, attributes) => {
    const classValue = attributes.match(/\bclass\s*=\s*["']([^"']*)["']/i)?.[1] || "";
    const styleValue = attributes.match(/\bstyle\s*=\s*["']([^"']*)["']/i)?.[1] || "";
    const isInactiveAppPage = ["section", "div"].includes(tagName) &&
      classValue.split(/\s+/).includes("page") &&
      !classValue.split(/\s+/).includes("active");
    const isHidden = /(?:^|\s)hidden(?:\s|=|$)/i.test(attributes) ||
      /\baria-hidden\s*=\s*["']true["']/i.test(attributes) ||
      /\binert(?:\s|=|$)/i.test(attributes) ||
      /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\s*(?:;|$)/i.test(styleValue);
    return isInactiveAppPage || isHidden;
  });
  return visible;
}

function extractApplicationSection(html, pageId) {
  const source = String(html || "");
  const opening = new RegExp("<(?:section|div)\\b[^>]*\\bid=[\\\"']" + pageId + "[\\\"'][^>]*>", "i").exec(source);
  if (!opening) return "";
  const contentStart = opening.index + opening[0].length;
  const pageOpenings = /<(?:section|div)\b[^>]*class=["']([^"']*)["'][^>]*>/gi;
  pageOpenings.lastIndex = contentStart;
  let next = null;
  let candidate;
  while ((candidate = pageOpenings.exec(source))) {
    if (candidate[1].split(/\s+/).includes("page")) {
      next = candidate;
      break;
    }
  }
  const mainEnd = source.indexOf("</main>", contentStart);
  const contentEnd = next ? next.index : mainEnd >= 0 ? mainEnd : source.length;
  return source.slice(contentStart, contentEnd);
}

export function extractApplicationViews(html) {
  const source = String(html || "");
  const views = new Map();
  const controls = [...source.matchAll(/<(?:button|a)\b([^>]*)>([\s\S]*?)<\/(?:button|a)>/gi)];
  for (const match of controls) {
    const route = match[1].match(/showPage\s*\(\s*['"]([^'"]+)['"]\s*\)/i);
    if (!route) continue;
    const pageId = route[1].trim();
    if (!/^[A-Za-z][A-Za-z0-9_-]{1,79}$/.test(pageId) || views.has(pageId)) continue;
    const label = cleanMarkup(match[2]).slice(0, 120);
    const sectionHtml = extractApplicationSection(source, pageId);
    const sectionExists = Boolean(sectionHtml);
    const titleMatch = sectionHtml.match(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/i);
    const subheadings = [...sectionHtml.matchAll(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/gi)]
      .map(item => cleanMarkup(item[1])).filter(Boolean).slice(0, 5);
    const contentExcerpt = cleanMarkup(sectionHtml
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")).slice(0, 360);
    views.set(pageId, {
      pageId,
      label: label || pageId,
      sectionExists,
      heading: cleanMarkup(titleMatch?.[1] || ""),
      subheadings,
      contentExcerpt,
      indexableUrl: false
    });
  }
  return [...views.values()];
}

export function auditHtml(html, requestedUrl, finalUrl, status, contentType, responseHeaders = {}) {
  const titleTags = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
  const title = cleanMarkup(titleTags[0]?.[1] || "");
  const description = metaContent(html, "description");
  const ogTitle = metaContent(html, "og:title");
  const ogDescription = metaContent(html, "og:description");
  const ogImage = metaContent(html, "og:image");
  const structuredDataCount = (html.match(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>/gi) || []).length;
  const canonicalTag = (html.match(/<link\b[^>]*>/gi) || []).find(tag => /\brel\s*=\s*["'][^"']*canonical[^"']*["']/i.test(tag));
  const canonicalRaw = canonicalTag?.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1] || "";
  let canonical = "";
  try { if (canonicalRaw) canonical = new URL(canonicalRaw, finalUrl).href; } catch { canonical = ""; }
  const lang = html.match(/<html\b[^>]*\blang\s*=\s*["']([^"']+)["']/i)?.[1] || "";
  const viewport = /<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(html);
  const headerRobots = String(responseHeaders["x-robots-tag"] || responseHeaders["X-Robots-Tag"] || "");
  const robots = (metaContent(html, "robots") + " " + headerRobots).toLowerCase().trim();
  const visibleHtml = extractVisibleContentMarkup(html);
  const h1 = [...visibleHtml.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(m => cleanMarkup(m[1])).filter(Boolean);
  const h2 = [...visibleHtml.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)].map(m => cleanMarkup(m[1])).filter(Boolean);
  const headingLevels = [...visibleHtml.matchAll(/<h([1-6])\b[^>]*>/gi)].map(match => Number(match[1]));
  const headingJumps = headingLevels.some((level, index) => index > 0 && level > headingLevels[index - 1] + 1);
  const images = [...visibleHtml.matchAll(/<img\b[^>]*>/gi)].map(m => ({
    alt: m[0].match(/\balt\s*=\s*["']([^"']*)["']/i)?.[1] ?? null
  }));
  const linkTags = [...visibleHtml.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
  const links = linkTags.map(match => match[1].match(/\bhref\s*=\s*["']([^"'#]+)["']/i)?.[1]).filter(Boolean);
  const emptyLinks = linkTags.filter(match => !cleanMarkup(match[2]) && !/<img\b[^>]*\balt\s*=\s*["'][^"']+["']/i.test(match[2]) && !/<svg\b[\s\S]*?<title\b[^>]*>[\s\S]*?<\/title>/i.test(match[2]) && !/\b(?:aria-label|title)\s*=\s*["'][^"']+["']/i.test(match[1])).length;
  const contentText = cleanMarkup(visibleHtml.replace(/<[^>]*>/g, " "));
  const wordCount = contentText.split(/\s+/).filter(Boolean).length;
  const internalUrls = [...new Set(links.map(href => {
    try {
      const target = new URL(href, finalUrl);
      if (target.hostname !== new URL(finalUrl).hostname || !["http:", "https:"].includes(target.protocol)) return "";
      target.hash = "";
      return isLikelyPageUrl(target) ? target.href : "";
    } catch { return ""; }
  }).filter(Boolean))].slice(0, 100);
  const applicationViews = extractApplicationViews(html);
  const findings = [];
  const add = (severity, code, titleText, detail, action) => findings.push({
    severity,
    priority: severity === "critical" ? "فوری" : severity === "warning" ? "مهم" : "مناسب",
    code, title: titleText, detail,
    action: action || (severity === "good" ? "اقدام اصلاحی ضروری برای این مورد شناسایی نشد." : "این مورد را اصلاح کن و سپس صفحه را دوباره بررسی کن.")
  });

  if (!title) add("critical", "missing-title", "عنوان صفحه وجود ندارد", "تگ title در HTML دریافت‌شده پیدا نشد.", "در بخش head یک عنوان اختصاصی و توصیفی اضافه کن؛ موضوع اصلی صفحه را طبیعی و نزدیک ابتدای عنوان بیاور.");
  else if (title.length < 25 || title.length > 60) add("warning", "title-length", "طول عنوان نیاز به بازبینی دارد", "عنوان فعلی " + title.length + " نویسه است؛ بازه ۲۵ تا ۶۰ نویسه فقط یک راهنمای نگارشی است، نه قانون قطعی رتبه‌بندی.", "عنوان را طوری بازنویسی کن که موضوع صفحه و ارزش پیشنهادی را شفاف کند؛ از تکرار کلمه کلیدی و عنوان گمراه‌کننده پرهیز کن.");
  else add("good", "title-ok", "عنوان صفحه ثبت شده است", "عنوان " + title.length + " نویسه دارد.");
  if (!description) add("critical", "missing-description", "توضیحات متا وجود ندارد", "متای description در HTML پیدا نشد.", "برای همین صفحه یک توضیح منحصربه‌فرد بنویس که موضوع، مزیت اصلی و در صورت تناسب دعوت به اقدام را طبیعی بیان کند.");
  else if (description.length < 70 || description.length > 160) add("warning", "description-length", "طول توضیحات متا قابل بازبینی است", "توضیحات فعلی " + description.length + " نویسه است؛ طول مناسب به دستگاه و عبارت جست‌وجو وابسته است و عدد ثابت تضمین نمایش نیست.", "متن را موجز و اختصاصی کن؛ مهم‌ترین پیام را در ابتدای توضیح قرار بده و فقط اطلاعات واقعی صفحه را وعده بده.");
  else add("good", "description-ok", "توضیحات متا ثبت شده است", "طول توضیحات " + description.length + " نویسه است.");
  if (h1.length === 0) add("critical", "missing-h1", "تیتر اصلی H1 پیدا نشد", "در HTML دریافت‌شده تیتر H1 شناسایی نشد.", "یک H1 قابل‌مشاهده و دقیق برای موضوع اصلی صفحه اضافه کن؛ تیتر باید با محتوای واقعی صفحه هم‌خوان باشد.");
  else if (h1.length > 1) add("warning", "multiple-h1", "چند H1 در صفحه وجود دارد", "تعداد H1های شناسایی‌شده: " + h1.length + "؛ وجود چند H1 لزوماً خطای قطعی نیست، اما ممکن است ساختار را مبهم کند.", "بررسی کن کدام تیتر عنوان اصلی صفحه است و زیرعنوان‌ها را با سلسله‌مراتب منطقی مرتب کن.");
  else add("good", "h1-ok", "یک H1 در صفحه وجود دارد", h1[0].slice(0, 180));
  if (!viewport) add("warning", "missing-viewport", "تنظیم viewport پیدا نشد", "متاتگ viewport در head شناسایی نشد.", "در head مقدار meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" را اضافه کن و صفحه را در موبایل بازبینی کن.");
  else add("good", "viewport-ok", "تنظیم viewport وجود دارد", "متاتگ viewport شناسایی شد.");
  if (!lang) add("warning", "missing-lang", "زبان سند مشخص نشده است", "ویژگی lang روی تگ html شناسایی نشد.", "زبان اصلی محتوای صفحه را در ویژگی html lang ثبت کن؛ برای نمونه lang=\"fa\" برای فارسی.");
  else add("good", "lang-ok", "زبان صفحه مشخص است", "زبان ثبت‌شده: " + lang);
  const missingAlt = images.filter(image => image.alt === null || !image.alt.trim()).length;
  if (missingAlt) add("warning", "image-alt", "تصاویر بدون متن جایگزین", missingAlt + " تصویر از " + images.length + " تصویر، alt خالی یا ناموجود دارد.", "برای تصاویر معنادار، alt کوتاه و توصیفی بنویس؛ برای تصاویر تزئینی alt خالی (alt=\"\") بگذار.");
  else if (images.length) add("good", "image-alt-ok", "برای تصاویر متن جایگزین ثبت شده", images.length + " تصویر بررسی شد.");
  if (!canonical) add("warning", "missing-canonical", "نشانی canonical پیدا نشد", "تگ canonical در HTML دریافت‌شده پیدا نشد؛ نبود آن به‌تنهایی اثبات‌کننده مشکل ایندکس نیست.", "اگر صفحه نسخه‌های URL تکراری دارد، canonical را به نسخه ترجیحی همین محتوا تنظیم کن؛ ابتدا نیاز واقعی را بررسی کن.");
  else add("good", "canonical-ok", "نشانی canonical ثبت شده است", canonical);
  if (/noindex/.test(robots)) add("critical", "noindex", "صفحه دارای دستور noindex است", "متای robots شامل noindex است و می‌تواند از ایندکس‌شدن صفحه جلوگیری کند.", "اگر صفحه باید در نتایج جست‌وجو دیده شود، noindex را از meta robots و تنظیمات معادل حذف کن؛ سپس دسترسی خزنده را بررسی کن.");
  if (/nofollow/.test(robots)) add("warning", "nofollow-page", "دستور nofollow روی صفحه وجود دارد", "متای robots شامل nofollow است و به خزنده‌ها می‌گوید لینک‌های صفحه را دنبال نکنند.", "اگر هدف، کشف لینک‌های داخلی صفحه است، عمدی‌بودن nofollow را در متای robots و هدر X-Robots-Tag بررسی کن.");
  if (headingJumps) add("warning", "heading-hierarchy", "پرش در سلسله‌مراتب تیترها دیده شد", "در ترتیب تیترهای HTML حداقل یک سطح هدینگ بیش از یک پله جلو رفته است.", "ترتیب تیترها را بر اساس ساختار معنایی مرتب کن؛ مثلاً بعد از H2 مستقیم به H4 نرو و از هدینگ صرفاً برای بزرگ‌کردن فونت استفاده نکن.");
  if (emptyLinks) add("warning", "empty-links", "لینک‌های بدون نام قابل‌دسترسی پیدا شد", emptyLinks + " پیوند فاقد متن قابل‌استخراج و فاقد aria-label یا title است.", "برای هر پیوند، متن کوتاه و معنادار یا aria-label توصیفی تعیین کن تا مقصد لینک روشن باشد.");
  if (titleTags.length > 1) add("warning", "multiple-title", "چند تگ title در صفحه وجود دارد", titleTags.length + " تگ title در HTML پیدا شد.", "در head فقط یک تگ title نگه دار و مطمئن شو عنوان نهایی متعلق به همین صفحه است.");
  if (!ogTitle || !ogDescription || !ogImage) add("warning", "social-preview", "اطلاعات پیش‌نمایش شبکه‌های اجتماعی کامل نیست", "Open Graph: عنوان " + (ogTitle ? "دارد" : "ندارد") + "، توضیح " + (ogDescription ? "دارد" : "ندارد") + "، تصویر " + (ogImage ? "دارد" : "ندارد") + ".", "og:title، og:description و og:image را با عنوان، توضیح و تصویر مناسب همین صفحه تکمیل کن؛ این موارد بیشتر روی پیش‌نمایش اشتراک‌گذاری اثر دارند و جایگزین سئوی فنی نیستند.");
  if (!structuredDataCount) add("warning", "structured-data", "داده ساختاریافته JSON-LD شناسایی نشد", "اسکریپت application/ld+json در HTML اولیه پیدا نشد؛ ممکن است داده ساختاریافته با روش دیگری تزریق شود.", "اگر برای نوع محتوای صفحه نوع معتبر و مرتبطی از داده ساختاریافته وجود دارد، آن را مطابق محتوای قابل‌مشاهده اضافه و اعتبارسنجی کن؛ داده ساختگی یا نامرتبط نساز.");
  if (new URL(finalUrl).protocol !== "https:") add("warning", "not-https", "صفحه با HTTPS بارگذاری نشد", "نشانی نهایی بررسی‌شده با HTTP بارگذاری شد.", "گواهی TLS معتبر فعال کن و درخواست‌های HTTP را به نسخه HTTPS هدایت کن؛ canonical و لینک‌های داخلی را هم هماهنگ کن.");
  if (wordCount < 120) add("warning", "low-content", "متن قابل‌استخراج صفحه کم است", "حدود " + wordCount + " واژه از HTML اولیه استخراج شد؛ محتوای رندرشده با جاوااسکریپت ممکن است در این شمارش نباشد و حداقل تعداد واژه معیار قطعی کیفیت نیست.", "صفحه را از نظر پاسخ به نیت جست‌وجو، پوشش موضوع و تجربه کاربر بازبینی کن؛ صرفاً برای افزایش تعداد واژه متن اضافه نکن.");
  if (!findings.some(item => item.severity === "critical" || item.severity === "warning")) add("good", "baseline-ok", "مورد مهمی در بررسی پایه پیدا نشد", "این بررسی جایگزین ارزیابی کامل فنی و تجربه کاربری نیست.");
  const counts = { critical: 0, warning: 0, good: 0 };
  for (const item of findings) counts[item.severity] += 1;
  return {
    requestedUrl, finalUrl, status, contentType, title, description, canonical,
    applicationViews,
    lang, viewport, robots: robots || "تنظیم نشده", h1, h2, h2Count: h2.length,
    contentExcerpt: contentText.slice(0, 1800), internalUrls,
    headingLevels, headingJumps, imageCount: images.length, imagesMissingAlt: missingAlt,
    internalLinks: links.filter(href => { try { return new URL(href, finalUrl).hostname === new URL(finalUrl).hostname; } catch { return false; } }).length,
    externalLinks: links.filter(href => { try { return new URL(href, finalUrl).hostname !== new URL(finalUrl).hostname; } catch { return false; } }).length,
    emptyLinks, ogTitle, ogDescription, ogImage, structuredDataCount,
    titleTagCount: titleTags.length, wordCount, htmlBytes: new TextEncoder().encode(html).length,
    counts, findings,
    indexability: { indexable: status >= 200 && status < 300 && !/noindex/.test(robots), robots: robots || "تنظیم نشده", canonical, canonicalSelf: Boolean(canonical && canonical.replace(/\/$/, "") === finalUrl.replace(/\/$/, "")) }
  };
}

async function fetchPage(startUrl, options = {}) {
  let current = startUrl;
  const allowedHost = String(options.allowedHost || "").toLowerCase();
  const timeoutMs = Number(options.timeoutMs) || FETCH_TIMEOUT_MS;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const url = normalizePublicUrl(current);
    if (!url) throw new Error("URL_BLOCKED");
    if (allowedHost && url.hostname.toLowerCase() !== allowedHost) throw new Error("CROSS_HOST_REDIRECT");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url.href, {
        method: "GET", redirect: "manual", signal: controller.signal,
        headers: { "User-Agent": "NAVA-SEO-Audit/1.0 (+https://honrrpower-a11y.github.io/nava/)", "Accept": "text/html,application/xhtml+xml;q=0.9" }
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        if (hop === MAX_REDIRECTS) throw new Error("TOO_MANY_REDIRECTS");
        const location = response.headers.get("location");
        if (!location) throw new Error("REDIRECT_INVALID");
        current = new URL(location, url).href;
        continue;
      }
      if (!response.ok) throw new Error("HTTP_" + response.status);
      const type = response.headers.get("content-type") || "";
      if (!/text\/html|application\/xhtml\+xml/i.test(type)) throw new Error("NOT_HTML");
      return { html: await readBounded(response), finalUrl: url.href, status: response.status, contentType: type, headers: { "x-robots-tag": response.headers.get("x-robots-tag") || "" } };
    } finally { clearTimeout(timeout); }
  }
  throw new Error("TOO_MANY_REDIRECTS");
}

export function parseSitemapLocations(xml, baseUrl) {
  const type = /<sitemapindex\b/i.test(String(xml || "")) ? "index" : "urlset";
  const base = new URL(baseUrl);
  const locations = [...String(xml || "").matchAll(/<loc\b[^>]*>([\s\S]*?)<\/loc>/gi)]
    .map(match => cleanMarkup(String(match[1] || "").replace(/<!\[CDATA\[|\]\]>/g, "")))
    .map(value => {
      try {
        const url = new URL(value, base);
        if (!["http:", "https:"].includes(url.protocol) || url.hostname.toLowerCase() !== base.hostname.toLowerCase() ||
            url.username || url.password || (url.port && !["80", "443"].includes(url.port))) return "";
        url.hash = "";
        return url.href;
      } catch { return ""; }
    }).filter(Boolean);
  return { type, locations: [...new Set(locations)] };
}

async function fetchBoundedText(startUrl, allowedHost, maxBytes = MAX_SITEMAP_BYTES) {
  let current = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const url = normalizePublicUrl(current);
    if (!url || url.hostname.toLowerCase() !== allowedHost.toLowerCase()) throw new Error("URL_BLOCKED");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), DISCOVERY_TIMEOUT_MS);
    try {
      const response = await fetch(url.href, {
        method: "GET", redirect: "manual", signal: controller.signal,
        headers: { "User-Agent": "NAVA-SEO-Audit/1.0 (+https://honrrpower-a11y.github.io/nava/)", "Accept": "text/plain,application/xml,text/xml;q=0.9,*/*;q=0.1" }
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        if (hop === MAX_REDIRECTS) throw new Error("TOO_MANY_REDIRECTS");
        const location = response.headers.get("location");
        if (!location) throw new Error("REDIRECT_INVALID");
        current = new URL(location, url).href;
        continue;
      }
      if (!response.ok) throw new Error("HTTP_" + response.status);
      return { text: await readBounded(response, maxBytes), finalUrl: url.href };
    } finally { clearTimeout(timeout); }
  }
  throw new Error("TOO_MANY_REDIRECTS");
}

function parseRobotsRules(text) {
  const rules = [];
  let agents = [];
  let groupRules = [];
  const flush = () => {
    if (agents.some(agent => agent === "*" || agent.includes("nava-seo-audit"))) rules.push(...groupRules);
    agents = [];
    groupRules = [];
  };
  for (const rawLine of String(text || "").split(/\r?\n/)) {
    const line = rawLine.split("#", 1)[0].trim();
    if (!line) continue;
    const agent = line.match(/^user-agent\s*:\s*(.+)$/i);
    if (agent) {
      if (agents.length && groupRules.length) flush();
      agents.push(agent[1].trim().toLowerCase());
      continue;
    }
    const rule = line.match(/^(allow|disallow)\s*:\s*(.*)$/i);
    if (rule && agents.length && rule[2].trim()) groupRules.push({ type: rule[1].toLowerCase(), path: rule[2].trim() });
  }
  if (agents.length) flush();
  return rules;
}

function isRobotsAllowed(urlValue, rules) {
  const url = new URL(urlValue);
  const target = url.pathname + url.search;
  let bestLength = -1;
  let allowed = true;
  for (const rule of rules) {
    const pattern = rule.path.replace(/\*$/, "");
    if (!pattern || !target.startsWith(pattern)) continue;
    if (pattern.length > bestLength || (pattern.length === bestLength && rule.type === "allow")) {
      bestLength = pattern.length;
      allowed = rule.type === "allow";
    }
  }
  return allowed;
}

function rankDiscoveredUrl(value) {
  try {
    const url = new URL(value);
    const depth = url.pathname.split("/").filter(Boolean).length;
    let score = 100 - depth * 12;
    if (/product|service|category|course|pricing|contact|about|blog|article|shop/i.test(url.pathname)) score += 12;
    if (url.pathname === "/" || url.pathname === "") score += 100;
    return score;
  } catch { return 0; }
}

export async function discoverSite(input) {
  const rawUrl = safeNaviText(input?.url, 2048);
  const normalized = normalizePublicUrl(rawUrl);
  if (!normalized) throw new Error("URL_BLOCKED");
  const initialHost = normalized.hostname.toLowerCase();
  let robotsText = "";
  let robotsFetched = false;
  try {
    const robots = await fetchBoundedText(new URL("/robots.txt", normalized.origin).href, initialHost, 120_000);
    robotsText = robots.text;
    robotsFetched = true;
  } catch { /* robots.txt is optional; the default sitemap path is still tried. */ }
  const initialRules = parseRobotsRules(robotsText);
  if (!isRobotsAllowed(normalized.href, initialRules)) throw new Error("ROBOTS_DISALLOW");

  const home = await fetchPage(normalized.href, { timeoutMs: DISCOVERY_TIMEOUT_MS });
  const root = new URL(home.finalUrl);
  const rootHost = root.hostname.toLowerCase();
  if (rootHost !== initialHost) {
    robotsText = "";
    robotsFetched = false;
    try {
      const robots = await fetchBoundedText(new URL("/robots.txt", root.origin).href, rootHost, 120_000);
      robotsText = robots.text;
      robotsFetched = true;
    } catch { /* robots.txt is optional on the canonical host too. */ }
  }
  const robotsRules = parseRobotsRules(robotsText);
  if (!isRobotsAllowed(home.finalUrl, robotsRules)) throw new Error("ROBOTS_DISALLOW");
  const homeReport = auditHtml(home.html, normalized.href, home.finalUrl, home.status, home.contentType, home.headers);
  const sitemapSeeds = [...robotsText.matchAll(/^\s*sitemap\s*:\s*(\S+)\s*$/gim)].map(match => match[1]);
  if (!sitemapSeeds.length) sitemapSeeds.push(new URL("sitemap.xml", root.href).href);

  const sitemapQueue = [...new Set(sitemapSeeds)];
  const sitemapFiles = [];
  const sitemapErrors = [];
  const sitemapUrls = new Set();
  let sitemapCursor = 0;
  while (sitemapCursor < sitemapQueue.length && sitemapCursor < MAX_SITEMAP_FILES) {
    const batch = sitemapQueue.slice(sitemapCursor, Math.min(sitemapCursor + CRAWL_CONCURRENCY, MAX_SITEMAP_FILES));
    sitemapCursor += batch.length;
    const results = await Promise.all(batch.map(async sitemapUrl => {
      try {
        const fetched = await fetchBoundedText(sitemapUrl, rootHost, MAX_SITEMAP_BYTES);
        return { sitemapUrl, fetched, parsed: parseSitemapLocations(fetched.text, fetched.finalUrl) };
      } catch (error) {
        return { sitemapUrl, error: String(error?.message || "SITEMAP_FETCH_FAILED").slice(0, 100) };
      }
    }));
    for (const result of results) {
      if (result.error) {
        sitemapErrors.push({ url: result.sitemapUrl, error: result.error });
        continue;
      }
      sitemapFiles.push(result.fetched.finalUrl);
      if (result.parsed.type === "index") {
        for (const child of result.parsed.locations) {
          if (sitemapQueue.length >= MAX_SITEMAP_FILES) break;
          if (!sitemapQueue.includes(child)) sitemapQueue.push(child);
        }
      } else {
        for (const pageUrl of result.parsed.locations) {
          if (isLikelyPageUrl(new URL(pageUrl)) && isRobotsAllowed(pageUrl, robotsRules)) sitemapUrls.add(pageUrl);
          if (sitemapUrls.size >= MAX_DISCOVERED_URLS) break;
        }
      }
    }
  }

  const manualUrlErrors = [];
  const manualUrls = [];
  const supplied = Array.isArray(input?.urls) ? input.urls.slice(0, 10) : [];
  for (const value of supplied) {
    const candidate = normalizePublicUrl(String(value || ""));
    if (!candidate || candidate.hostname.toLowerCase() !== rootHost || !isLikelyPageUrl(candidate) || !isRobotsAllowed(candidate.href, robotsRules)) {
      manualUrlErrors.push(String(value || "").slice(0, 300));
      continue;
    }
    manualUrls.push(candidate.href);
  }

  const discovered = new Set([home.finalUrl, ...sitemapUrls, ...homeReport.internalUrls, ...manualUrls]);
  const discoveredCandidates = [...new Set([...sitemapUrls, ...homeReport.internalUrls])]
    .filter(value => {
      try {
        const url = new URL(value);
        return url.hostname.toLowerCase() === rootHost && isLikelyPageUrl(url) && isRobotsAllowed(url.href, robotsRules);
      } catch { return false; }
    })
    .sort((a, b) => rankDiscoveredUrl(b) - rankDiscoveredUrl(a));
  const candidates = [...new Set([...manualUrls, ...discoveredCandidates])];
  const requestedLimit = Number(input?.maxPages);
  const auditLimit = Number.isFinite(requestedLimit) ? Math.max(10, Math.min(MAX_AUDIT_PAGES, Math.floor(requestedLimit))) : MAX_AUDIT_PAGES;
  const queue = candidates.filter(value => value !== home.finalUrl).slice(0, auditLimit - 1);
  const reports = [homeReport];
  const failures = [];
  let cursor = 0;
  while (cursor < queue.length && reports.length < auditLimit) {
    const batch = queue.slice(cursor, cursor + CRAWL_CONCURRENCY);
    cursor += batch.length;
    const results = await Promise.all(batch.map(async url => {
      try {
        const page = await fetchPage(url, { timeoutMs: DISCOVERY_TIMEOUT_MS, allowedHost: rootHost });
        return { url, report: auditHtml(page.html, url, page.finalUrl, page.status, page.contentType, page.headers) };
      } catch (error) {
        return { url, error: String(error?.message || "PAGE_FETCH_FAILED").slice(0, 120) };
      }
    }));
    for (const result of results) {
      if (result.report) {
        reports.push(result.report);
        for (const linked of result.report.internalUrls || []) {
          if (!discovered.has(linked)) {
            discovered.add(linked);
            if (reports.length + queue.length - cursor < auditLimit && isRobotsAllowed(linked, robotsRules)) queue.push(linked);
          }
        }
      } else failures.push({ url: result.url, error: result.error });
      if (reports.length >= auditLimit) break;
    }
  }

  const allUrls = [...new Set([...discovered, ...sitemapUrls])].slice(0, MAX_DISCOVERED_URLS);
  const auditedByUrl = new Map(reports.map(report => [report.finalUrl, report]));
  const inboundCounts = new Map(reports.map(report => [report.finalUrl, 0]));
  const internalLinkGraph = reports.map(report => {
    const targets = [...new Set((report.internalUrls || []).filter(target => auditedByUrl.has(target)))];
    targets.forEach(target => inboundCounts.set(target, (inboundCounts.get(target) || 0) + 1));
    return { source: report.finalUrl, targets };
  });
  const groupBy = selector => {
    const groups = new Map();
    reports.forEach(report => {
      const value = String(selector(report) || "").trim().toLocaleLowerCase();
      if (!value) return;
      if (!groups.has(value)) groups.set(value, []);
      groups.get(value).push(report.finalUrl);
    });
    return [...groups.entries()].filter(([, urls]) => urls.length > 1).map(([value, urls]) => ({ value, urls }));
  };
  const duplicateTitles = groupBy(report => report.title);
  const duplicateDescriptions = groupBy(report => report.description);
  const orphanCandidates = reports.filter(report => report.finalUrl !== home.finalUrl && inboundCounts.get(report.finalUrl) === 0)
    .map(report => ({ url: report.finalUrl, confidence: "فقط در گراف صفحات ممیزی‌شده؛ لینک ورودی از صفحات ممیزی‌نشده ممکن است وجود داشته باشد" }));
  const siteFindings = [];
  if (duplicateTitles.length) siteFindings.push({ severity: "warning", code: "duplicate-title", title: "عنوان تکراری میان صفحات ممیزی‌شده", count: duplicateTitles.length, groups: duplicateTitles });
  if (duplicateDescriptions.length) siteFindings.push({ severity: "warning", code: "duplicate-description", title: "توضیحات متای تکراری میان صفحات ممیزی‌شده", count: duplicateDescriptions.length, groups: duplicateDescriptions });
  const noindexPages = reports.filter(report => report.indexability && !report.indexability.indexable).map(report => report.finalUrl);
  if (noindexPages.length) siteFindings.push({ severity: "critical", code: "noindex-pages", title: "صفحات دارای noindex یا پاسخ غیرموفق", count: noindexPages.length, urls: noindexPages });
  if (orphanCandidates.length) siteFindings.push({ severity: "warning", code: "orphan-candidates", title: "صفحات بدون لینک ورودی در نمونه ممیزی‌شده", count: orphanCandidates.length, urls: orphanCandidates.map(item => item.url), confidence: "نامزد بررسی؛ یتیم‌بودن قطعی نیست چون همه صفحات سایت ممیزی نشده‌اند" });
  return {
    site: { requestedUrl: normalized.href, finalUrl: home.finalUrl, host: rootHost },
    discovery: {
      robotsUrl: new URL("/robots.txt", root.origin).href,
      robotsFetched,
      sitemapFiles,
      sitemapErrors,
      discoveredUrlCount: allUrls.length,
      discoveredUrls: allUrls,
      auditedCount: reports.length,
      auditLimit,
      truncated: allUrls.length > reports.length || sitemapUrls.size >= MAX_DISCOVERED_URLS,
      pages: reports,
      siteFindings,
      duplicateTitles,
      duplicateDescriptions,
      orphanCandidates,
      internalLinkGraph,
      indexabilitySummary: { indexable: reports.filter(report => report.indexability?.indexable).length, notIndexable: noindexPages.length },
      applicationViews: homeReport.applicationViews || [],
      applicationViewCount: (homeReport.applicationViews || []).length,
      failures,
      manualUrlErrors
    },
    checkedAt: new Date().toISOString()
  };
}

export async function handleSeoRoute({ request, env, origin, corsOrigin }) {
  const pathname = new URL(request.url).pathname;
  if (pathname !== "/seo-audit" && pathname !== "/seo-discover") return null;
  if (request.method !== "POST") return fail("روش درخواست پشتیبانی نمی‌شود.", 405, corsOrigin);
  if (origin !== ALLOWED_ORIGIN) return fail("مبدأ درخواست مجاز نیست.", 403, corsOrigin);
  const auth = await authorizeNaviRequest(request, env);
  if (!auth.valid) return fail(auth.error || "برای استفاده از تحلیل سئو وارد حساب شو.", auth.status || 401, corsOrigin);
  let input;
  try { input = await request.json(); } catch { return fail("نشانی سایت معتبر نیست.", 400, corsOrigin); }
  const rawUrl = safeNaviText(input?.url, 2048);
  const normalized = normalizePublicUrl(rawUrl);
  if (!normalized) return fail("فقط نشانی عمومی HTTP یا HTTPS معتبر پذیرفته می‌شود؛ نشانی‌های محلی و شبکه خصوصی مجاز نیستند.", 400, corsOrigin);
  if (pathname === "/seo-discover") {
    try {
      const result = await discoverSite({ ...input, url: normalized.href });
      return json({ success: true, ...result }, 200, corsOrigin);
    } catch (error) {
      const message = error?.message || "";
      const userMessage = message === "ROBOTS_DISALLOW" ? "طبق robots.txt اجازه بررسی صفحه اصلی وجود ندارد."
        : message === "URL_BLOCKED" ? "نشانی سایت یا مسیر انتقال آن عمومی و مجاز نیست."
        : message === "PAGE_TOO_LARGE" ? "حجم صفحه یا نقشه سایت از حد مجاز بیشتر است."
        : message.startsWith("HTTP_") ? "سایت پاسخ خطای HTTP " + message.slice(5) + " برگرداند."
        : "کشف صفحات سایت انجام نشد؛ دسترسی عمومی به صفحه اصلی را بررسی کن.";
      return fail(userMessage, 422, corsOrigin);
    }
  }
  try {
    const page = await fetchPage(normalized.href);
    const report = auditHtml(page.html, normalized.href, page.finalUrl, page.status, page.contentType, page.headers);
    return json({ success: true, report, checkedAt: new Date().toISOString() }, 200, corsOrigin);
  } catch (error) {
    const message = error?.message || "";
    const userMessage = message === "URL_BLOCKED" ? "مسیر انتقال صفحه به یک نشانی غیرمجاز می‌رسد."
      : message === "PAGE_TOO_LARGE" ? "حجم HTML صفحه برای بررسی از حد مجاز بیشتر است."
      : message === "NOT_HTML" ? "نشانی واردشده یک صفحه HTML قابل بررسی برنگرداند."
      : message === "TOO_MANY_REDIRECTS" ? "تعداد انتقال‌های صفحه بیش از حد مجاز است."
      : message === "REDIRECT_INVALID" ? "انتقال صفحه نشانی معتبری ندارد."
      : message.startsWith("HTTP_") ? "سایت پاسخ خطای HTTP " + message.slice(5) + " برگرداند."
      : "دریافت صفحه ممکن نشد؛ ممکن است سایت در دسترس نباشد یا اتصال را محدود کرده باشد.";
    return fail(userMessage, 422, corsOrigin);
  }
}
