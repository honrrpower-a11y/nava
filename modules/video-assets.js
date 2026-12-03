import { json } from "./shared.js";
import { authorizeNaviRequest } from "./navi-auth.js";

const ALLOWED_IMAGE_HOSTS = new Set(["upload.wikimedia.org", "commons.wikimedia.org"]);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function clean(value, max = 120) {
  return String(value || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
}

export async function handleVideoAssetsRoute({ request, env, url, corsOrigin }) {
  if (!url.pathname.startsWith("/video-assets/")) return null;
  if (request.method !== "GET") return json({ success: false, error: "روش درخواست پشتیبانی نمی‌شود." }, 405, corsOrigin);

  const auth = await authorizeNaviRequest(request, env);
  if (!auth.valid) return json({ success: false, error: auth.error, code: auth.code }, auth.status, corsOrigin);

  if (url.pathname === "/video-assets/search-images") {
    const query = clean(url.searchParams.get("q"), 120);
    if (query.length < 2) return json({ success: false, error: "موضوع جست‌وجوی تصویر کوتاه یا خالی است." }, 400, corsOrigin);
    const api = new URL("https://commons.wikimedia.org/w/api.php");
    api.searchParams.set("action", "query");
    api.searchParams.set("generator", "search");
    api.searchParams.set("gsrsearch", query);
    api.searchParams.set("gsrnamespace", "6");
    api.searchParams.set("gsrlimit", "10");
    api.searchParams.set("prop", "imageinfo");
    api.searchParams.set("iiprop", "url|extmetadata");
    api.searchParams.set("iiurlwidth", "1400");
    api.searchParams.set("format", "json");
    api.searchParams.set("origin", "*");
    try {
      const response = await fetch(api, { headers: { "User-Agent": "NAVA-VideoStudio/1.0 (licensed media search)" } });
      if (!response.ok) return json({ success: false, error: "جست‌وجوی تصاویر در Wikimedia Commons در دسترس نیست." }, 502, corsOrigin);
      const data = await response.json();
      const pages = Object.values(data.query?.pages || {});
      const images = pages.map(page => {
        const info = page.imageinfo?.[0] || {};
        const meta = info.extmetadata || {};
        const license = clean(meta.LicenseShortName?.value, 80);
        const licenseUrl = clean(meta.LicenseUrl?.value, 300);
        const usage = (license + " " + licenseUrl).toLowerCase();
        // Accept reusable CC0/public-domain and attribution licenses (CC BY / CC BY-SA).
        // Attribution is shown in the studio's source-credit panel; exclude NC/ND variants.
        const attributionLicense = /\bcc\s*by(?:-sa)?(?:\s|$)/i.test(license) ||
          /creativecommons\.org\/licenses\/by(?:-sa)?\//i.test(licenseUrl);
        const permitted = /cc0|public domain/i.test(usage) || attributionLicense;
        if (!permitted || !info.thumburl || !info.url) return null;
        const source = new URL(info.url);
        if (!ALLOWED_IMAGE_HOSTS.has(source.hostname)) return null;
        return {
          title: clean(page.title?.replace(/^File:/, ""), 160),
          thumbnail: info.thumburl,
          sourceUrl: info.url,
          license,
          licenseUrl,
          artist: clean(meta.Artist?.value?.replace(/<[^>]*>/g, " "), 180),
          attributionRequired: /true/i.test(meta.AttributionRequired?.value || "")
        };
      }).filter(Boolean).slice(0, 5);
      return json({ success: true, provider: "Wikimedia Commons", query, images }, 200, corsOrigin);
    } catch (error) {
      return json({ success: false, error: "جست‌وجوی تصویر با خطا روبه‌رو شد.", details: clean(error.message, 240) }, 502, corsOrigin);
    }
  }

  if (url.pathname === "/video-assets/image") {
    const raw = url.searchParams.get("url") || "";
    let source;
    try { source = new URL(raw); } catch { return json({ success: false, error: "نشانی تصویر معتبر نیست." }, 400, corsOrigin); }
    if (source.protocol !== "https:" || !ALLOWED_IMAGE_HOSTS.has(source.hostname)) {
      return json({ success: false, error: "میزبان تصویر مجاز نیست." }, 403, corsOrigin);
    }
    try {
      const response = await fetch(source, { headers: { "User-Agent": "NAVA-VideoStudio/1.0" } });
      if (!response.ok) return json({ success: false, error: "دریافت تصویر از منبع ناموفق بود." }, 502, corsOrigin);
      const type = response.headers.get("Content-Type") || "";
      const length = Number(response.headers.get("Content-Length") || 0);
      if (!type.startsWith("image/") || (length && length > MAX_IMAGE_BYTES)) {
        return json({ success: false, error: "نوع یا حجم تصویر برای استفاده در ویدئو مجاز نیست." }, 415, corsOrigin);
      }
      const bytes = await response.arrayBuffer();
      if (!bytes.byteLength || bytes.byteLength > MAX_IMAGE_BYTES) return json({ success: false, error: "حجم تصویر بیش از حد مجاز است." }, 413, corsOrigin);
      return new Response(bytes, { status: 200, headers: {
        "Content-Type": type,
        "Content-Length": String(bytes.byteLength),
        "Access-Control-Allow-Origin": corsOrigin,
        "Cache-Control": "private, max-age=300",
        "X-Nava-Media-Source": "Wikimedia Commons"
      }});
    } catch (error) {
      return json({ success: false, error: "دریافت تصویر ناموفق بود.", details: clean(error.message, 240) }, 502, corsOrigin);
    }
  }

  return json({ success: false, error: "مسیر دارایی ویدئو پیدا نشد." }, 404, corsOrigin);
}
