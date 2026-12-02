// WordPress REST integration for NAVA SEO Studio.
// Credentials are validated before storage and encrypted at rest. Publishing is never enabled here.
import { json } from "./shared.js";
import { ALLOWED_ORIGIN } from "./config.js";
import { authorizeNaviRequest } from "./navi-auth.js";

const API_ROOT = "/wp-json/wp/v2/";
const MAX_CONTENT = 100_000;
const SEO_META_CANDIDATES = {
  seoTitle: ["_yoast_wpseo_title", "rank_math_title"],
  metaDescription: ["_yoast_wpseo_metadesc", "rank_math_description"]
};
let schemaPromise = null;

const fail = (message, status, corsOrigin, code) =>
  json({ success: false, error: message, ...(code ? { code } : {}) }, status, corsOrigin);

function b64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromB64url(value) {
  const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
async function cryptoKey(env) {
  if (!env.GSC_TOKEN_ENCRYPTION_KEY) throw new Error("WP_ENCRYPTION_NOT_CONFIGURED");
  const raw = fromB64url(env.GSC_TOKEN_ENCRYPTION_KEY);
  if (raw.length !== 32) throw new Error("WP_ENCRYPTION_KEY_INVALID");
  return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
async function encryptCredentials(value, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await cryptoKey(env);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(value))
  );
  return { ciphertext: b64url(new Uint8Array(encrypted)), iv: b64url(iv) };
}
async function decryptCredentials(row, env) {
  const key = await cryptoKey(env);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64url(row.token_iv) }, key, fromB64url(row.token_ciphertext)
  );
  return JSON.parse(new TextDecoder().decode(plain));
}
async function ensureSchema(db) {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await db.prepare(`
        CREATE TABLE IF NOT EXISTS wp_site_connections (
          owner_id TEXT PRIMARY KEY,
          site_url TEXT NOT NULL,
          username TEXT NOT NULL,
          token_ciphertext TEXT NOT NULL,
          token_iv TEXT NOT NULL,
          site_name TEXT NOT NULL DEFAULT '',
          connected_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )
      `).run();
      await db.prepare(`
        CREATE TABLE IF NOT EXISTS wp_seo_change_backups (
          change_id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          site_url TEXT NOT NULL,
          post_type TEXT NOT NULL,
          post_id INTEGER NOT NULL,
          before_json TEXT NOT NULL,
          after_json TEXT NOT NULL,
          before_modified TEXT NOT NULL,
          after_modified TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'applied',
          applied_at TEXT NOT NULL,
          rolled_back_at TEXT
        )
      `).run();
    })().catch(error => { schemaPromise = null; throw error; });
  }
  await schemaPromise;
}
function normalizeSiteUrl(input) {
  let url;
  try { url = new URL(String(input || "").trim()); } catch { return null; }
  const host = url.hostname.toLowerCase();
  const ipLiteral = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(":");
  if (url.protocol !== "https:" || url.username || url.password || ipLiteral ||
      host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host.endsWith(".internal") || !host.includes(".") || /\/(?:wp-admin|wp-json)(?:\/|$)/i.test(url.pathname) || (url.port && url.port !== "443")) return null;
  url.search = "";
  url.hash = "";
  url.pathname = url.pathname.replace(/\/+$/, "");
  return url;
}
function wpApiUrl(siteUrl, resource) {
  return new URL(API_ROOT.slice(1) + resource, siteUrl.replace(/\/+$/, "") + "/").href;
}
function authHeader(username, password) {
  const bytes = new TextEncoder().encode(username + ":" + password);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return "Basic " + btoa(binary);
}
async function wpRequest(siteUrl, credentials, resource, options = {}) {
  const response = await fetch(wpApiUrl(siteUrl, resource), {
    method: options.method || "GET",
    redirect: "manual",
    signal: AbortSignal.timeout(10_000),
    headers: {
      Authorization: authHeader(credentials.username, credentials.appPassword),
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {})
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {})
  });
  if (response.status >= 300 && response.status < 400) throw new Error("WP_REDIRECT_BLOCKED");
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const code = data?.code || "";
    if (response.status === 401 || response.status === 403) throw new Error("WP_AUTH_DENIED");
    if (response.status === 404) throw new Error("WP_REST_NOT_AVAILABLE");
    if (code === "rest_cannot_create" || code === "rest_cannot_edit") throw new Error("WP_PERMISSION_DENIED");
    throw new Error("WP_API_FAILED");
  }
  return data;
}
async function connection(db, ownerId) {
  return db.prepare(
    "SELECT owner_id, site_url, username, token_ciphertext, token_iv, site_name, connected_at, updated_at FROM wp_site_connections WHERE owner_id = ? LIMIT 1"
  ).bind(ownerId).first();
}

function normalizeTechnicalFields(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const allowed = ["title", "content", "excerpt", "slug", "seoTitle", "metaDescription"];
  const fields = {};
  for (const key of allowed) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    const value = String(input[key] ?? "").trim();
    if (key === "title" && (!value || value.length > 200)) return null;
    if (key === "content" && (!value || value.length > MAX_CONTENT)) return null;
    if (key === "excerpt" && value.length > 500) return null;
    if (key === "seoTitle" && value.length > 200) return null;
    if (key === "metaDescription" && value.length > 500) return null;
    if (key === "slug" && (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) || value.length > 180)) return null;
    fields[key] = value;
  }
  return Object.keys(fields).length ? fields : null;
}
async function supportedSeoMetaKeys(siteUrl, credentials, type) {
  const restType = type === "posts" ? "post" : "page";
  try {
    const details = await wpRequest(siteUrl, credentials, "types/" + restType + "?context=edit");
    const registered = details?.schema?.properties?.meta?.properties || {};
    return Object.fromEntries(Object.entries(SEO_META_CANDIDATES).map(([field, candidates]) =>
      [field, candidates.find(key => Object.prototype.hasOwnProperty.call(registered, key)) || ""]));
  } catch {
    return { seoTitle: "", metaDescription: "" };
  }
}
function editableWordPressSnapshot(item, supportedMeta = {}) {
  const meta = item?.meta && typeof item.meta === "object" ? item.meta : {};
  return {
    title: String(item?.title?.raw ?? item?.title?.rendered ?? ""),
    content: String(item?.content?.raw ?? item?.content?.rendered ?? ""),
    excerpt: String(item?.excerpt?.raw ?? item?.excerpt?.rendered ?? ""),
    slug: String(item?.slug || ""),
    status: String(item?.status || ""),
    modified: String(item?.modified || ""),
    seoMeta: Object.fromEntries(Object.entries(supportedMeta).filter(([, key]) => key).map(([field, key]) => [field, String(meta[key] ?? "")]))
  };
}

function analyzeWordPressContentItem(item, type, siteUrl, supportedMeta = {}) {
  const title = String(item?.title?.raw ?? item?.title?.rendered ?? "").replace(/<[^>]*>/g, " ").trim();
  const content = String(item?.content?.raw ?? item?.content?.rendered ?? "");
  const plain = content.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/\s+/g, " ").trim();
  const wordCount = plain ? plain.split(/\s+/).length : 0;
  const h1Count = (content.match(/<h1\b/gi) || []).length;
  const h2Count = (content.match(/<h2\b/gi) || []).length;
  const imageTags = content.match(/<img\b[^>]*>/gi) || [];
  const missingAlt = imageTags.filter(tag => {
    const match = tag.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    return !match || !String(match[1] ?? match[2] ?? match[3] ?? "").trim();
  });
  const links = content.match(/<a\b[^>]*\bhref\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi) || [];
  let internalLinks = 0;
  for (const tag of links) {
    const match = tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const href = String(match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
    if (!href || href.startsWith("#") || /^(mailto:|tel:|javascript:)/i.test(href)) continue;
    try {
      const target = new URL(href, siteUrl);
      if (target.hostname === new URL(siteUrl).hostname) internalLinks += 1;
    } catch {}
  }
  const meta = item?.meta && typeof item.meta === "object" ? item.meta : {};
  const descriptionKey = supportedMeta.metaDescription;
  const metaDescription = descriptionKey ? String(meta[descriptionKey] ?? "").trim() : "";
  const findings = [];
  const add = (code, severity, titleText, detail, recommendation) =>
    findings.push({ code, severity, title: titleText, detail, recommendation });
  if (!title) add("WP_CONTENT_TITLE_MISSING", "critical", "عنوان صفحه ثبت نشده", "عنوان محتوای WordPress خالی است.", "عنوان روشن و منطبق با هدف صفحه بنویس.");
  else if (title.length > 70) add("WP_CONTENT_TITLE_LONG", "warning", "عنوان صفحه طولانی است", "عنوان فعلی " + title.length + " نویسه دارد؛ طول به‌تنهایی معیار قطعی کیفیت نیست.", "عنوان را بدون حذف موضوع اصلی و با حفظ وضوح بازنویسی کن.");
  if (descriptionKey && !metaDescription) add("WP_CONTENT_META_DESCRIPTION_MISSING", "warning", "توضیحات متا ثبت نشده", "فیلد توضیحات متا از طریق REST API قابل‌خواندن است اما مقدار آن خالی است.", "توضیح منحصربه‌فرد و دقیق متناسب با محتوای همین صفحه بنویس.");
  else if (metaDescription && (metaDescription.length < 70 || metaDescription.length > 170))
    add("WP_CONTENT_META_DESCRIPTION_LENGTH", "info", "طول توضیحات متا نیازمند بازبینی", "توضیحات متا " + metaDescription.length + " نویسه دارد؛ طول به‌تنهایی عامل رتبه‌بندی یا معیار قطعی نیست.", "متن را از نظر وضوح، پوشش موضوع و دعوت به اقدام بررسی کن.");
  if (!h1Count) add("WP_CONTENT_H1_MISSING", "warning", "تیتر اصلی H1 در محتوای صفحه پیدا نشد", "در HTML محتوای دریافت‌شده تگ H1 وجود ندارد؛ عنوان قالب ممکن است جداگانه نمایش داده شود.", "ساختار صفحه را بررسی و در صورت نبود تیتر اصلی، یک H1 معنادار اضافه کن.");
  else if (h1Count > 1) add("WP_CONTENT_MULTIPLE_H1", "info", "چند H1 در محتوای صفحه وجود دارد", "تعداد H1های موجود در محتوای WordPress: " + h1Count + ".", "سلسله‌مراتب تیترها را بازبینی کن؛ چند H1 لزوماً خطای فنی قطعی نیست.");
  if (missingAlt.length) add("WP_CONTENT_IMAGE_ALT_MISSING", "warning", "تصویر بدون متن جایگزین", missingAlt.length + " تصویر از " + imageTags.length + " تصویر، alt خالی یا ثبت‌نشده دارند.", "برای تصاویر معنادار متن جایگزین توصیفی و متناسب با خود تصویر ثبت کن؛ تصاویر تزئینی می‌توانند alt خالی داشته باشند.");
  if (wordCount > 0 && wordCount < 80) add("WP_CONTENT_THIN_REVIEW", "info", "حجم متن کم است و نیاز به بررسی دارد", "حدود " + wordCount + " واژه در محتوای قابل‌استخراج دیده شد؛ کوتاهی به‌تنهایی به معنی کیفیت پایین نیست.", "بررسی کن آیا صفحه برای پاسخ کامل به نیاز مخاطب کافی است؛ متن را صرفاً برای افزایش تعداد واژه‌ها طولانی نکن.");
  if (wordCount >= 100 && !internalLinks) add("WP_CONTENT_NO_INTERNAL_LINKS", "info", "لینک داخلی در متن پیدا نشد", "در محتوای قابل‌دسترسی، لینک داخلی شناسایی نشد.", "در صورت ارتباط موضوعی، به صفحات واقعی و مرتبط سایت لینک بده.");
  return {
    id: Number(item.id), type, status: String(item.status || ""), modified: String(item.modified || ""),
    url: String(item.link || ""), title, slug: String(item.slug || ""), wordCount,
    h1Count, h2Count, imageCount: imageTags.length, imagesMissingAlt: missingAlt.length,
    internalLinks, metaDescriptionAvailable: Boolean(descriptionKey), findings
  };
}

function editableMediaSnapshot(item) {
  return {
    altText: String(item?.alt_text ?? ""),
    caption: String(item?.caption?.raw ?? item?.caption?.rendered ?? ""),
    modified: String(item?.modified || ""),
    sourceUrl: String(item?.source_url || ""),
    mimeType: String(item?.mime_type || "")
  };
}
function wpEditResource(type, id) {
  return (type === "posts" ? "posts/" : "pages/") + String(id) + "?context=edit";
}

function messageFor(error) {
  const code = error?.message || "";
  if (code === "WP_ENCRYPTION_NOT_CONFIGURED" || code === "WP_ENCRYPTION_KEY_INVALID") return "ذخیره امن اتصال وردپرس هنوز در تنظیمات سرور آماده نیست.";
  if (code === "WP_AUTH_DENIED") return "نام کاربری یا رمز برنامه وردپرس درست نیست، یا این حساب اجازه دسترسی به REST API را ندارد.";
  if (code === "WP_REST_NOT_AVAILABLE") return "نشانی REST API وردپرس پیدا نشد؛ آدرس اصلی سایت و فعال‌بودن REST API را بررسی کن.";
  if (code === "WP_PERMISSION_DENIED") return "این حساب وردپرس اجازه ساخت پیش‌نویس ندارد؛ نقش و مجوز کاربر را بررسی کن.";
  if (code === "WP_REDIRECT_BLOCKED") return "سایت درخواست اتصال را به نشانی دیگری منتقل کرد؛ آدرس نهایی HTTPS سایت را وارد کن.";
  return "ارتباط با WordPress انجام نشد. آدرس سایت و در دسترس بودن آن را بررسی کن.";
}

export async function handleWordPressRoute({ request, origin, corsOrigin, env }) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/wp/")) return null;
  if (origin !== ALLOWED_ORIGIN) return fail("مبدأ درخواست مجاز نیست.", 403, corsOrigin);
  if (!["GET", "POST", "DELETE"].includes(request.method)) return fail("روش درخواست پشتیبانی نمی‌شود.", 405, corsOrigin);
  const auth = await authorizeNaviRequest(request, env);
  if (!auth.valid) return fail(auth.error || "ابتدا وارد حساب NAVI شو.", auth.status || 401, corsOrigin);
  const db = env.NAVA_DB;
  try { await ensureSchema(db); } catch {
    return fail("پایگاه داده اتصال وردپرس آماده نشد؛ کمی بعد دوباره تلاش کن.", 503, corsOrigin, "WP_SCHEMA_NOT_READY");
  }
  const ownerId = auth.user.id;

  if (url.pathname === "/wp/connect" && request.method === "POST") {
    let input;
    try { input = await request.json(); } catch { return fail("اطلاعات اتصال کامل نیست.", 400, corsOrigin); }
    const site = normalizeSiteUrl(input?.siteUrl);
    const username = String(input?.username || "").trim().slice(0, 100);
    const appPassword = String(input?.appPassword || "").replace(/\s+/g, "").slice(0, 200);
    if (!site || !username || appPassword.length < 12) {
      return fail("آدرس HTTPS سایت، نام کاربری و رمز برنامه معتبر وردپرس را وارد کن.", 400, corsOrigin, "WP_INPUT_INVALID");
    }
    const credentials = { username, appPassword };
    try {
      const user = await wpRequest(site.href, credentials, "users/me?context=edit");
      const roles = Array.isArray(user?.roles) ? user.roles : [];
      if (!user?.id || !roles.some(role => ["administrator", "editor"].includes(role))) {
        return fail("برای اتصال، حساب وردپرس باید دست‌کم نقش ویرایشگر (Editor) داشته باشد.", 403, corsOrigin, "WP_ROLE_INSUFFICIENT");
      }
      const encrypted = await encryptCredentials(credentials, env);
      const now = new Date().toISOString();
      await db.prepare(
        "INSERT INTO wp_site_connections (owner_id, site_url, username, token_ciphertext, token_iv, site_name, connected_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(owner_id) DO UPDATE SET site_url=excluded.site_url, username=excluded.username, token_ciphertext=excluded.token_ciphertext, token_iv=excluded.token_iv, site_name=excluded.site_name, connected_at=excluded.connected_at, updated_at=excluded.updated_at"
      ).bind(ownerId, site.href, username, encrypted.ciphertext, encrypted.iv, String(user?.name || site.hostname).slice(0, 200), now, now).run();
      return json({ success: true, connected: true, siteUrl: site.href, siteName: String(user?.name || site.hostname), userName: String(user?.name || username), roles }, 200, corsOrigin);
    } catch (error) {
      return fail(messageFor(error), error.message === "WP_AUTH_DENIED" ? 401 : 422, corsOrigin, error.message || "WP_CONNECT_FAILED");
    }
  }

  if (url.pathname === "/wp/status" && request.method === "GET") {
    const row = await connection(db, ownerId);
    return json({ success: true, connected: Boolean(row), siteUrl: row?.site_url || null, siteName: row?.site_name || null, username: row?.username || null, connectedAt: row?.connected_at || null }, 200, corsOrigin);
  }

  if (url.pathname === "/wp/connection" && request.method === "DELETE") {
    await db.prepare("DELETE FROM wp_site_connections WHERE owner_id = ?").bind(ownerId).run();
    return json({ success: true, connected: false }, 200, corsOrigin);
  }

  const row = await connection(db, ownerId);
  if (!row) return fail("ابتدا سایت وردپرسی را متصل کن.", 409, corsOrigin, "WP_NOT_CONNECTED");
  let credentials;
  try { credentials = await decryptCredentials(row, env); } catch {
    return fail("رمز اتصال امن قابل بازیابی نیست؛ سایت را دوباره متصل کن.", 503, corsOrigin, "WP_CREDENTIALS_UNAVAILABLE");
  }

  if (url.pathname === "/wp/media" && request.method === "GET") {
    const search = String(url.searchParams.get("search") || "").trim().slice(0, 100);
    try {
      const query = new URLSearchParams({ per_page: "30", page: "1", media_type: "image", context: "edit", _fields: "id,date,modified,slug,link,alt_text,caption,source_url,mime_type" });
      if (search) query.set("search", search);
      const items = await wpRequest(row.site_url, credentials, "media?" + query.toString());
      return json({ success: true, items: Array.isArray(items) ? items.filter(item => String(item.mime_type || "").startsWith("image/")).map(item => ({
        id: Number(item.id), modified: String(item.modified || ""), title: String(item.slug || item.title?.rendered || ""),
        altText: String(item.alt_text || ""), sourceUrl: String(item.source_url || ""), mimeType: String(item.mime_type || "")
      })) : [] }, 200, corsOrigin);
    } catch (error) { return fail(messageFor(error), 502, corsOrigin, error.message); }
  }

  if (url.pathname === "/wp/media-item" && request.method === "GET") {
    const id = Number(url.searchParams.get("id"));
    if (!Number.isSafeInteger(id) || id < 1) return fail("شناسه تصویر معتبر نیست.", 400, corsOrigin, "WP_MEDIA_ID_INVALID");
    try {
      const item = await wpRequest(row.site_url, credentials, "media/" + id + "?context=edit");
      if (!String(item.mime_type || "").startsWith("image/")) return fail("فایل انتخاب‌شده تصویر نیست.", 422, corsOrigin, "WP_MEDIA_NOT_IMAGE");
      return json({ success: true, media: { id, ...editableMediaSnapshot(item) } }, 200, corsOrigin);
    } catch (error) { return fail(messageFor(error), 502, corsOrigin, error.message); }
  }

  if (url.pathname === "/wp/media-alt-change" && request.method === "POST") {
    let input;
    try { input = await request.json(); } catch { return fail("درخواست اصلاح متن جایگزین معتبر نیست.", 400, corsOrigin); }
    if (input?.confirmed !== true) return fail("برای تغییر متن جایگزین تصویر، تأیید صریح لازم است.", 400, corsOrigin, "WP_CONFIRMATION_REQUIRED");
    const id = Number(input?.id);
    const expectedModified = String(input?.expectedModified || "").trim();
    const expectedSnapshot = input?.expectedSnapshot && typeof input.expectedSnapshot === "object" ? input.expectedSnapshot : null;
    const altText = String(input?.altText ?? "").trim();
    if (!Number.isSafeInteger(id) || id < 1 || !expectedModified || !expectedSnapshot || !altText || altText.length > 500) {
      return fail("تصویر، نسخه فعلی و متن جایگزین ۱ تا ۵۰۰ نویسه‌ای لازم است.", 400, corsOrigin, "WP_MEDIA_ALT_INVALID");
    }
    try {
      const resource = "media/" + id + "?context=edit";
      const current = await wpRequest(row.site_url, credentials, resource);
      if (!String(current.mime_type || "").startsWith("image/")) return fail("فایل انتخاب‌شده تصویر نیست.", 422, corsOrigin, "WP_MEDIA_NOT_IMAGE");
      const before = editableMediaSnapshot(current);
      if (!before.modified || before.modified !== expectedModified || before.altText !== String(expectedSnapshot.altText ?? "")) {
        return fail("تصویر از زمان بارگذاری تغییر کرده است. دوباره آن را بارگذاری کن.", 409, corsOrigin, "WP_MEDIA_STALE");
      }
      if (before.altText === altText) return fail("متن جایگزین با مقدار فعلی یکسان است.", 409, corsOrigin, "WP_MEDIA_NO_CHANGE");
      const changeId = crypto.randomUUID();
      const appliedAt = new Date().toISOString();
      await db.prepare(
        "INSERT INTO wp_seo_change_backups (change_id, owner_id, site_url, post_type, post_id, before_json, after_json, before_modified, after_modified, status, applied_at) VALUES (?, ?, ?, 'media', ?, ?, ?, ?, ?, 'applying', ?)"
      ).bind(changeId, ownerId, row.site_url, id, JSON.stringify(before), JSON.stringify({ altText }), before.modified, "", appliedAt).run();
      try {
        const updated = await wpRequest(row.site_url, credentials, resource, { method: "POST", body: { alt_text: altText } });
        const after = editableMediaSnapshot(updated);
        if (after.altText !== altText) throw new Error("WP_MEDIA_VERIFY_FAILED");
        await db.prepare(
          "UPDATE wp_seo_change_backups SET after_modified = ?, after_json = ?, status = 'applied' WHERE change_id = ? AND owner_id = ?"
        ).bind(after.modified || appliedAt, JSON.stringify(after), changeId, ownerId).run();
        return json({ success: true, change: { id: changeId, mediaId: id, type: "media", status: "applied", appliedAt, modified: after.modified, altText: after.altText } }, 200, corsOrigin);
      } catch (error) {
        await db.prepare("UPDATE wp_seo_change_backups SET status = 'failed' WHERE change_id = ? AND owner_id = ?").bind(changeId, ownerId).run();
        throw error;
      }
    } catch (error) {
      if (error?.message === "WP_MEDIA_STALE") return fail("تصویر از زمان بارگذاری تغییر کرده است؛ دوباره آن را بارگذاری کن.", 409, corsOrigin, error.message);
      if (error?.message === "WP_MEDIA_VERIFY_FAILED") return fail("WordPress تغییر را پذیرفت، اما متن جایگزین در بازخوانی تأیید نشد؛ نسخه پشتیبان نگهداری شده است.", 502, corsOrigin, error.message);
      return fail(messageFor(error), 502, corsOrigin, error.message);
    }
  }

  if (url.pathname === "/wp/content-audit" && request.method === "GET") {
    const limit = Math.max(10, Math.min(100, Number(url.searchParams.get("limit")) || 50));
    try {
      const [pageMeta, postMeta] = await Promise.all([
        supportedSeoMetaKeys(row.site_url, credentials, "pages"),
        supportedSeoMetaKeys(row.site_url, credentials, "posts")
      ]);
      const fetchType = async type => {
        const query = new URLSearchParams({
          per_page: String(limit), page: "1", status: "publish", context: "edit",
          orderby: "modified", order: "desc",
          _fields: "id,status,modified,link,title,slug,content,meta"
        });
        const items = await wpRequest(row.site_url, credentials, type + "?" + query.toString());
        return Array.isArray(items) ? items : [];
      };
      const [pages, posts] = await Promise.all([fetchType("pages"), fetchType("posts")]);
      const rows = [
        ...pages.map(item => analyzeWordPressContentItem(item, "pages", row.site_url, pageMeta)),
        ...posts.map(item => analyzeWordPressContentItem(item, "posts", row.site_url, postMeta))
      ];
      const titleGroups = new Map();
      rows.forEach(item => {
        const key = item.title.toLocaleLowerCase().replace(/\s+/g, " ").trim();
        if (key) titleGroups.set(key, [...(titleGroups.get(key) || []), item]);
      });
      for (const group of titleGroups.values()) if (group.length > 1) {
        group.forEach(item => item.findings.push({
          code: "WP_CONTENT_DUPLICATE_TITLE", severity: "warning", title: "عنوان تکراری بین چند صفحه",
          detail: "همین عنوان در " + group.length + " محتوای منتشرشده دیده شد: " + group.map(entry => entry.url).join(" | "),
          recommendation: "هدف و نیت هر صفحه را مقایسه کن و برای هر صفحه عنوان متمایز بنویس؛ صرف تشابه عنوان اثبات‌کننده محتوای تکراری نیست."
        }));
      }
      const findingsCount = rows.reduce((sum, item) => sum + item.findings.length, 0);
      return json({ success: true, siteUrl: row.site_url, scannedAt: new Date().toISOString(),
        limits: { pages: limit, posts: limit }, scanned: { pages: pages.length, posts: posts.length, total: rows.length },
        findingsCount, items: rows }, 200, corsOrigin);
    } catch (error) {
      return fail(messageFor(error), 502, corsOrigin, error.message);
    }
  }

  if (url.pathname === "/wp/pages" && request.method === "GET") {
    const search = String(url.searchParams.get("search") || "").trim().slice(0, 100);
    const type = url.searchParams.get("type") === "posts" ? "posts" : "pages";
    try {
      const query = new URLSearchParams({ per_page: "30", page: "1", status: "publish,draft,pending,private", context: "edit", _fields: "id,type,status,date,modified,link,title,slug" });
      if (search) query.set("search", search);
      const items = await wpRequest(row.site_url, credentials, type + "?" + query.toString());
      return json({ success: true, type, items: Array.isArray(items) ? items.map(item => ({
        id: Number(item.id), status: String(item.status || ""), link: String(item.link || ""),
        title: String(item.title?.rendered || item.title?.raw || ""), slug: String(item.slug || ""),
        modified: String(item.modified || "")
      })) : [] }, 200, corsOrigin);
    } catch (error) { return fail(messageFor(error), 502, corsOrigin, error.message); }
  }



  if (url.pathname === "/wp/technical-changes" && request.method === "GET") {
    try {
      const result = await db.prepare(
        "SELECT change_id, post_type, post_id, status, applied_at, rolled_back_at FROM wp_seo_change_backups WHERE owner_id = ? AND site_url = ? ORDER BY applied_at DESC LIMIT 20"
      ).bind(ownerId, row.site_url).all();
      return json({ success: true, changes: Array.isArray(result.results) ? result.results.map(item => ({
        id: String(item.change_id), type: String(item.post_type || "pages"),
        postId: Number(item.post_id), status: String(item.status || ""),
        appliedAt: String(item.applied_at || ""), rolledBackAt: String(item.rolled_back_at || "")
      })) : [] }, 200, corsOrigin);
    } catch {
      return fail("تاریخچه اصلاحات WordPress دریافت نشد.", 503, corsOrigin, "WP_HISTORY_UNAVAILABLE");
    }
  }

  if (url.pathname === "/wp/page" && request.method === "GET") {
    const id = Number(url.searchParams.get("id"));
    const type = url.searchParams.get("type") === "posts" ? "posts" : "pages";
    if (!Number.isSafeInteger(id) || id < 1) return fail("شناسه صفحه معتبر نیست.", 400, corsOrigin, "WP_PAGE_ID_INVALID");
    try {
      const item = await wpRequest(row.site_url, credentials, wpEditResource(type, id));
      const supportedMeta = await supportedSeoMetaKeys(row.site_url, credentials, type);
      const snapshot = editableWordPressSnapshot(item, supportedMeta);
      return json({ success: true, page: {
        id, type, link: String(item.link || ""), ...snapshot,
        seoMetaSupported: Object.fromEntries(Object.entries(supportedMeta).map(([field, key]) => [field, Boolean(key)]))
      } }, 200, corsOrigin);
    } catch (error) { return fail(messageFor(error), 502, corsOrigin, error.message); }
  }

  if (url.pathname === "/wp/technical-change" && request.method === "POST") {
    let input;
    try { input = await request.json(); } catch { return fail("درخواست اصلاح معتبر نیست.", 400, corsOrigin); }
    if (input?.confirmed !== true) return fail("برای اعمال تغییر زنده، تأیید صریح همان صفحه لازم است.", 400, corsOrigin, "WP_CONFIRMATION_REQUIRED");
    const id = Number(input?.id);
    const type = input?.type === "posts" ? "posts" : "pages";
    const expectedModified = String(input?.expectedModified || "").trim();
    const expectedSnapshot = input?.expectedSnapshot && typeof input.expectedSnapshot === "object" ? input.expectedSnapshot : null;
    const changes = normalizeTechnicalFields(input?.changes);
    if (!Number.isSafeInteger(id) || id < 1 || !expectedModified || !expectedSnapshot || !changes) {
      return fail("صفحه، نسخه فعلی و دست‌کم یک فیلد اصلاحی معتبر لازم است.", 400, corsOrigin, "WP_TECHNICAL_CHANGE_INVALID");
    }
    try {
      const resource = wpEditResource(type, id);
      const current = await wpRequest(row.site_url, credentials, resource);
      const supportedMeta = await supportedSeoMetaKeys(row.site_url, credentials, type);
      const before = editableWordPressSnapshot(current, supportedMeta);
      if (!["publish", "draft"].includes(before.status)) {
        return fail("این نوع وضعیت صفحه برای اصلاح مستقیم پشتیبانی نمی‌شود؛ فقط صفحه منتشرشده یا پیش‌نویس.", 409, corsOrigin, "WP_PAGE_STATUS_UNSUPPORTED");
      }
      const snapshotFields = ["title", "content", "excerpt", "slug", "status", "seoMeta"];
      const snapshotMatches = snapshotFields.every(key => JSON.stringify(expectedSnapshot[key] ?? "") === JSON.stringify(before[key] ?? ""));
      if (!before.modified || before.modified !== expectedModified || !snapshotMatches) {
        return fail("صفحه از زمان بارگذاری تغییر کرده است. دوباره آن را بارگذاری کن تا نسخه تازه بررسی شود.", 409, corsOrigin, "WP_PAGE_STALE");
      }
      const patch = {}, metaPatch = {};
      for (const key of Object.keys(changes)) {
        if (key === "seoTitle" || key === "metaDescription") {
          const metaKey = supportedMeta[key];
          if (!metaKey) return fail("افزونه سئوی سایت این فیلد را از طریق REST API برای ویرایش در دسترس نگذاشته است؛ هیچ تغییری اعمال نشد.", 422, corsOrigin, "WP_SEO_META_UNAVAILABLE");
          metaPatch[metaKey] = changes[key];
        } else patch[key] = changes[key];
      }
      if (Object.keys(metaPatch).length) patch.meta = metaPatch;
      const changeId = crypto.randomUUID();
      const appliedAt = new Date().toISOString();
      await db.prepare(
        "INSERT INTO wp_seo_change_backups (change_id, owner_id, site_url, post_type, post_id, before_json, after_json, before_modified, after_modified, status, applied_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'applying', ?)"
      ).bind(changeId, ownerId, row.site_url, type, id, JSON.stringify(before), JSON.stringify(changes), before.modified, "", appliedAt).run();
      try {
        const updated = await wpRequest(row.site_url, credentials, (type === "posts" ? "posts/" : "pages/") + id + "?context=edit", { method: "POST", body: patch });
        const after = editableWordPressSnapshot(updated, supportedMeta);
        await db.prepare(
          "UPDATE wp_seo_change_backups SET after_modified = ?, after_json = ?, status = 'applied' WHERE change_id = ? AND owner_id = ?"
        ).bind(after.modified || appliedAt, JSON.stringify(after), changeId, ownerId).run();
        return json({ success: true, change: {
          id: changeId, postId: id, type, status: "applied", appliedAt,
          modified: after.modified, link: String(updated.link || before.link || ""),
          changedFields: Object.keys(changes)
        } }, 200, corsOrigin);
      } catch (error) {
        await db.prepare(
          "UPDATE wp_seo_change_backups SET status = 'failed' WHERE change_id = ? AND owner_id = ?"
        ).bind(changeId, ownerId).run();
        throw error;
      }
    } catch (error) {
      if (error?.message === "WP_PAGE_STALE" || error?.message === "WP_PAGE_STATUS_UNSUPPORTED") {
        return fail(error.message === "WP_PAGE_STALE" ? "صفحه از زمان بارگذاری تغییر کرده است. دوباره آن را بارگذاری کن." : "این وضعیت صفحه برای اصلاح مستقیم پشتیبانی نمی‌شود.", 409, corsOrigin, error.message);
      }
      return fail(messageFor(error), 502, corsOrigin, error.message);
    }
  }

  if (url.pathname === "/wp/technical-change/rollback" && request.method === "POST") {
    let input;
    try { input = await request.json(); } catch { return fail("درخواست بازگردانی معتبر نیست.", 400, corsOrigin); }
    if (input?.confirmed !== true) return fail("برای بازگردانی باید تأیید صریح انجام شود.", 400, corsOrigin, "WP_CONFIRMATION_REQUIRED");
    const changeId = String(input?.changeId || "").trim().slice(0, 80);
    if (!changeId) return fail("شناسه تغییر برای بازگردانی لازم است.", 400, corsOrigin, "WP_CHANGE_ID_REQUIRED");
    try {
      const backup = await db.prepare(
        "SELECT * FROM wp_seo_change_backups WHERE change_id = ? AND owner_id = ? AND site_url = ? LIMIT 1"
      ).bind(changeId, ownerId, row.site_url).first();
      if (!backup || backup.status !== "applied") return fail("نسخه پشتیبان معتبر و بازگردانی‌نشده‌ای برای این تغییر پیدا نشد.", 404, corsOrigin, "WP_BACKUP_NOT_FOUND");
      const isMedia = backup.post_type === "media";
      const type = backup.post_type === "posts" ? "posts" : "pages";
      const resource = isMedia ? "media/" + Number(backup.post_id) + "?context=edit" : wpEditResource(type, backup.post_id);
      const current = await wpRequest(row.site_url, credentials, resource);
      const now = isMedia ? editableMediaSnapshot(current) : editableWordPressSnapshot(current);
      const expectedAfter = JSON.parse(backup.after_json);
      if (isMedia) {
        if (!String(current.mime_type || "").startsWith("image/") || now.altText !== String(expectedAfter.altText ?? "") || (backup.after_modified && now.modified !== backup.after_modified)) {
          return fail("این تصویر پس از اصلاح NAVA تغییر کرده است؛ برای جلوگیری از حذف تغییرات جدید، بازگردانی متوقف شد.", 409, corsOrigin, "WP_ROLLBACK_STALE");
        }
        const before = JSON.parse(backup.before_json);
        await wpRequest(row.site_url, credentials, resource, { method: "POST", body: { alt_text: before.altText } });
        const verifiedMedia = await wpRequest(row.site_url, credentials, resource);
        const verifiedMediaSnapshot = editableMediaSnapshot(verifiedMedia);
        if (String(verifiedMediaSnapshot.altText ?? "") !== String(before.altText ?? "")) {
          await db.prepare("UPDATE wp_seo_change_backups SET status = 'rollback_verification_failed', rolled_back_at = ? WHERE change_id = ? AND owner_id = ?").bind(new Date().toISOString(), changeId, ownerId).run();
          return fail("درخواست بازگردانی تصویر ثبت شد، اما بازخوانی مجدد مقدار قبلی را تأیید نکرد؛ بررسی دستی لازم است.", 502, corsOrigin, "WP_MEDIA_ROLLBACK_VERIFY_FAILED");
        }
        await db.prepare("UPDATE wp_seo_change_backups SET status = 'rolled_back', rolled_back_at = ? WHERE change_id = ? AND owner_id = ?").bind(new Date().toISOString(), changeId, ownerId).run();
        return json({ success: true, rolledBack: true, mediaId: Number(backup.post_id), modified: String(verifiedMediaSnapshot.modified || "") }, 200, corsOrigin);
      }
      const supportedMeta = await supportedSeoMetaKeys(row.site_url, credentials, type);
      const currentSnapshot = editableWordPressSnapshot(current, supportedMeta);
      const afterFieldsMatch = ["title", "content", "excerpt", "slug", "status", "seoMeta"]
        .every(key => JSON.stringify(currentSnapshot[key] ?? "") === JSON.stringify(expectedAfter[key] ?? ""));
      if ((backup.after_modified && now.modified !== backup.after_modified) || !afterFieldsMatch) {
        return fail("این صفحه پس از اصلاح NAVA دوباره تغییر کرده است؛ برای جلوگیری از حذف تغییرات جدید، بازگردانی خودکار متوقف شد.", 409, corsOrigin, "WP_ROLLBACK_STALE");
      }
      const before = JSON.parse(backup.before_json);
      const restoreBody = { title: before.title, content: before.content, excerpt: before.excerpt, slug: before.slug };
      const restoreMeta = {};
      for (const [field, value] of Object.entries(before.seoMeta || {})) {
        const metaKey = supportedMeta[field];
        if (metaKey) restoreMeta[metaKey] = value;
      }
      if (Object.keys(restoreMeta).length) restoreBody.meta = restoreMeta;
      const restoreResource = (type === "posts" ? "posts/" : "pages/") + Number(backup.post_id) + "?context=edit";
      await wpRequest(row.site_url, credentials, restoreResource, { method: "POST", body: restoreBody });
      const verifiedRestored = await wpRequest(row.site_url, credentials, restoreResource);
      const restoredSnapshot = editableWordPressSnapshot(verifiedRestored, supportedMeta);
      const beforeFieldsMatch = ["title", "content", "excerpt", "slug", "status", "seoMeta"]
        .every(key => JSON.stringify(restoredSnapshot[key] ?? "") === JSON.stringify(before[key] ?? ""));
      if (!beforeFieldsMatch) {
        await db.prepare(
          "UPDATE wp_seo_change_backups SET status = 'rollback_verification_failed', rolled_back_at = ? WHERE change_id = ? AND owner_id = ?"
        ).bind(new Date().toISOString(), changeId, ownerId).run();
        return fail("درخواست بازگردانی صفحه ثبت شد، اما بازخوانی مجدد همه فیلدهای قبلی را تأیید نکرد؛ بررسی دستی لازم است.", 502, corsOrigin, "WP_PAGE_ROLLBACK_VERIFY_FAILED");
      }
      await db.prepare(
        "UPDATE wp_seo_change_backups SET status = 'rolled_back', rolled_back_at = ? WHERE change_id = ? AND owner_id = ?"
      ).bind(new Date().toISOString(), changeId, ownerId).run();
      return json({ success: true, rolledBack: true, postId: Number(backup.post_id), modified: String(restoredSnapshot.modified || "") }, 200, corsOrigin);
    } catch (error) { return fail(messageFor(error), 502, corsOrigin, error.message); }
  }

  if (url.pathname === "/wp/draft" && request.method === "POST") {
    let input;
    try { input = await request.json(); } catch { return fail("محتوای پیش‌نویس معتبر نیست.", 400, corsOrigin); }
    if (input?.confirmed !== true) return fail("برای ساخت پیش‌نویس باید تأیید صریح انجام شود.", 400, corsOrigin, "WP_CONFIRMATION_REQUIRED");
    const title = String(input?.title || "").trim().slice(0, 200);
    const content = String(input?.content || "").trim();
    const excerpt = String(input?.excerpt || "").trim().slice(0, 500);
    const type = input?.type === "posts" ? "posts" : "pages";
    if (!title || !content || content.length > MAX_CONTENT) return fail("عنوان و متن پیش‌نویس لازم است؛ حداکثر حجم متن ۱۰۰ هزار نویسه است.", 400, corsOrigin, "WP_DRAFT_INVALID");
    try {
      const created = await wpRequest(row.site_url, credentials, type, {
        method: "POST",
        body: { title, content, excerpt, status: "draft" }
      });
      return json({ success: true, draft: { id: Number(created.id), title: String(created.title?.rendered || title), status: String(created.status || "draft"), editUrl: row.site_url + "/wp-admin/post.php?post=" + Number(created.id) + "&action=edit", link: String(created.link || "") } }, 201, corsOrigin);
    } catch (error) { return fail(messageFor(error), 502, corsOrigin, error.message); }
  }

  return fail("مسیر WordPress پیدا نشد.", 404, corsOrigin);
}
