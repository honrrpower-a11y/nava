import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { auditHtml, parseSitemapLocations } from "../modules/seo.js";

const baseUrl = "https://example.com/article";
const completeHtml = `
<!doctype html>
<html lang="fa">
<head>
  <title>راهنمای جامع انتخاب محصول مناسب برای خرید</title>
  <meta name="description" content="راهنمای کامل انتخاب محصول مناسب با بررسی ویژگی‌ها، مقایسه گزینه‌ها و نکات مهم خرید برای تصمیم بهتر.">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta property="og:title" content="راهنمای انتخاب محصول">
  <meta property="og:description" content="نکات مهم انتخاب">
  <meta property="og:image" content="https://example.com/cover.jpg">
  <link rel="canonical" href="https://example.com/article">
  <script type="application/ld+json">{\"@context\":\"https://schema.org\",\"@type\":\"Article\"}</script>
</head>
<body><h1>راهنمای انتخاب محصول</h1><h2>معیارهای مهم</h2><p>محتوای کامل صفحه</p><img src="/photo.jpg" alt="نمای محصول"><a href="/about">درباره ما</a></body>
</html>`;

test("SEO audit returns the core facts and no false warnings for a complete page", () => {
  const report = auditHtml(completeHtml, baseUrl, baseUrl, 200, "text/html");
  assert.equal(report.titleTagCount, 1);
  assert.equal(report.lang, "fa");
  assert.equal(report.viewport, true);
  assert.equal(report.canonical, baseUrl);
  assert.equal(report.imagesMissingAlt, 0);
  assert.equal(report.structuredDataCount, 1);
  assert.equal(report.headingJumps, false);
  assert.equal(report.findings.some(item => item.code === "missing-title"), false);
  assert.equal(report.findings.some(item => item.code === "social-preview"), false);
  assert.equal(report.indexability.indexable, true);
  assert.equal(report.indexability.canonicalSelf, true);
});

test("SEO audit explains critical indexing and structural issues with prioritized actions", () => {
  const html = `
    <html><head>
      <title>صفحه نمونه</title>
      <meta name="robots" content="noindex,nofollow">
      <meta name="description" content="توضیح کوتاه">
    </head><body>
      <h1>عنوان</h1><h3>پرش هدینگ</h3>
      <img src="/a.jpg"><a href="/next"><img src="/icon.svg"></a>
    </body></html>`;
  const report = auditHtml(html, "http://example.com", "http://example.com", 200, "text/html");
  const byCode = Object.fromEntries(report.findings.map(item => [item.code, item]));
  assert.equal(byCode.noindex.priority, "فوری");
  assert.match(byCode.noindex.action, /noindex/);
  assert.equal(byCode["heading-hierarchy"].priority, "مهم");
  assert.ok(byCode["heading-hierarchy"].action.length > 20);
  assert.ok(byCode["image-alt"].action.includes("alt"));
  assert.ok(byCode["social-preview"].action.includes("og:title"));
  assert.ok(byCode["structured-data"].action.includes("JSON-LD") || byCode["structured-data"].detail.includes("application/ld+json"));
  assert.ok(byCode["not-https"]);
  assert.ok(report.counts.critical >= 1);
});

test("SEO audit does not claim that missing canonical or low word count is a definite indexing failure", () => {
  const report = auditHtml("<html><head><title>صفحه کوتاه</title></head><body><h1>موضوع</h1></body></html>", baseUrl, baseUrl, 200, "text/html");
  const canonical = report.findings.find(item => item.code === "missing-canonical");
  const content = report.findings.find(item => item.code === "low-content");
  assert.match(canonical.detail, /به‌تنهایی اثبات‌کننده/);
  assert.match(content.detail, /معیار قطعی کیفیت نیست/);
});




test("NAVA homepage audit counts only its active page heading, not all studio headings", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const report = auditHtml(
    html,
    "https://honrrpower-a11y.github.io/nava/",
    "https://honrrpower-a11y.github.io/nava/",
    200,
    "text/html"
  );
  assert.deepEqual(report.h1, ["یک جهان، بی‌نهایت ایده"]);
  assert.ok(report.applicationViews.length >= 10, "hidden studio views remain available as separate architecture evidence");
});

test("SEO audit excludes hidden SPA panels from page metrics but still inventories them as app views", () => {
  const html = [
    "<html lang=\"fa\"><head><title>صفحه اصلی نوا</title><meta name=\"description\" content=\"توضیح صفحه اصلی نوا برای کاربران\"></head><body>",
    "<button onclick=\"showPage('logoPage')\">طراحی لوگو</button>",
    "<section class=\"page active\" id=\"homePage\"><h1>صفحه اصلی نوا</h1><h2>استودیوهای خلاقیت</h2><p>محتوای قابل مشاهده صفحه اصلی</p><a href=\"/business-guide.html\">راهنمای کسب‌وکار</a></section>",
    "<section class=\"page\" id=\"logoPage\"><h1>استودیوی طراحی لوگو</h1><h2>هویت بصری برند</h2><p>این محتوا در نمای مخفی برنامه است</p><a href=\"/hidden-logo-route\">لینک داخلی مخفی</a></section>",
    "<div hidden><h1>پنجره پنهان</h1><img src=\"/hidden.png\"></div>",
    "<div aria-hidden=\"true\"><h2>محتوای غیرقابل مشاهده</h2></div>",
    "<div style=\"display:none\"><h2>پنل غیرفعال</h2></div>",
    "</body></html>"
  ].join("");
  const report = auditHtml(html, baseUrl, baseUrl, 200, "text/html");
  assert.deepEqual(report.h1, ["صفحه اصلی نوا"]);
  assert.deepEqual(report.h2, ["استودیوهای خلاقیت"]);
  assert.equal(report.imageCount, 0);
  assert.deepEqual(report.internalUrls, ["https://example.com/business-guide.html"]);
  assert.equal(report.applicationViews.length, 1);
  assert.equal(report.applicationViews[0].pageId, "logoPage");
  assert.match(report.applicationViews[0].contentExcerpt, /هویت بصری برند/);
  assert.doesNotMatch(report.contentExcerpt, /نمای مخفی|پنجره پنهان|غیرفعال/);
});

test("SEO audit extracts real in-app SPA views without mislabeling them as indexable URLs", () => {
  const html = [
    "<html><body>",
    "<button onclick=\"showPage('logoPage')\">طراحی لوگو</button>",
    "<button onclick=\"showPage('bizPage')\">کسب‌وکار</button>",
    "<section class=\"page\" id=\"logoPage\"><div class=\"logo-studio-page\"><h1>طراحی لوگو</h1><h2>شناخت برند</h2></div></section>",
    "<section class=\"page\" id=\"bizPage\"><div class=\"nava-strategy-page\"><h1>کسب‌وکار</h1><h2>مدیریت مالی</h2></div></section>",
    "<button onclick=\"showPage('missingPage')\">بخش آزمایشی</button>",
    "</body></html>"
  ].join("");
  const report = auditHtml(html, baseUrl, baseUrl, 200, "text/html");
  assert.deepEqual(report.applicationViews.map(view => view.pageId), ["logoPage", "bizPage", "missingPage"]);
  assert.equal(report.applicationViews[0].sectionExists, true);
  assert.equal(report.applicationViews[0].heading, "طراحی لوگو");
  assert.deepEqual(report.applicationViews[0].subheadings, ["شناخت برند"]);
  assert.match(report.applicationViews[0].contentExcerpt, /شناخت برند/);
  assert.equal(report.applicationViews[2].sectionExists, false);
  assert.equal(report.applicationViews.every(view => view.indexableUrl === false), true);
});

test("SEO sitemap parser separates sitemap indexes and keeps only same-host public URLs", () => {
  const index = parseSitemapLocations(
    "<sitemapindex><sitemap><loc>https://example.com/sitemap-pages.xml</loc></sitemap><sitemap><loc>https://evil.example/sitemap.xml</loc></sitemap></sitemapindex>",
    "https://example.com/"
  );
  assert.equal(index.type, "index");
  assert.deepEqual(index.locations, ["https://example.com/sitemap-pages.xml"]);
  const pages = parseSitemapLocations(
    "<urlset><url><loc>https://example.com/</loc></url><url><loc>https://example.com/services</loc></url><url><loc>https://evil.example/phish</loc></url></urlset>",
    "https://example.com/"
  );
  assert.equal(pages.type, "urlset");
  assert.deepEqual(pages.locations, ["https://example.com/", "https://example.com/services"]);
});


test("SEO audit honors X-Robots-Tag noindex response headers", () => {
  const report = auditHtml(completeHtml, baseUrl, baseUrl, 200, "text/html", { "x-robots-tag": "noindex, nofollow" });
  assert.equal(report.indexability.indexable, false);
  assert.match(report.indexability.robots, /noindex/);
  assert.equal(report.findings.some(item => item.code === "noindex"), true);
});
