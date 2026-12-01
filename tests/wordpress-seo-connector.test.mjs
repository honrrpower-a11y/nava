import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const wordpress = readFileSync(new URL("../modules/wordpress.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../index.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const studio = readFileSync(new URL("../seo-studio.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../seo-studio.css", import.meta.url), "utf8");

test("WordPress connector encrypts application passwords and validates the HTTPS REST identity", () => {
  assert.match(wordpress, /encryptCredentials/);
  assert.match(wordpress, /AES-GCM/);
  assert.match(wordpress, /GSC_TOKEN_ENCRYPTION_KEY/);
  assert.match(wordpress, /users\/me\?context=edit/);
  assert.match(wordpress, /redirect:\s*"manual"/);
  assert.match(wordpress, /url\.protocol !== "https:"/);
  assert.match(wordpress, /WP_ROLE_INSUFFICIENT/);
  assert.match(wordpress, /authorizeNaviRequest/);
});

test("WordPress writes are limited to explicitly confirmed drafts", () => {
  assert.match(wordpress, /input\?\.confirmed !== true/);
  assert.match(wordpress, /status:\s*"draft"/);
  const draftRouteStart = wordpress.indexOf('url.pathname === "/wp/draft"');
  const draftRouteEnd = wordpress.indexOf('return fail("مسیر WordPress پیدا نشد."', draftRouteStart);
  assert.ok(draftRouteStart >= 0 && draftRouteEnd > draftRouteStart);
  assert.doesNotMatch(wordpress.slice(draftRouteStart, draftRouteEnd), /status:\s*"publish"/);
  assert.match(wordpress, /MAX_CONTENT = 100_000/);
  assert.match(wordpress, /DELETE FROM wp_site_connections/);
});

test("WordPress connection is routed through the production Worker", () => {
  assert.match(worker, /handleWordPressRoute/);
  assert.match(worker, /from "\.\/modules\/wordpress\.js"/);
});

test("SEO Studio exposes a guided WordPress connector without storing the password in the browser", () => {
  assert.match(html, /id="seoWordPressConnector"/);
  assert.match(html, /id="seoWordPressAppPassword"/);
  assert.match(html, /id="seoWordPressDraftConfirm"/);
  assert.match(html, /پیش‌نویس/);
  assert.match(studio, /function wordpressRequest/);
  assert.match(studio, /loadWordPressConnection\(\)/);
  assert.match(studio, /createWordPressDraft/);
  assert.match(studio, /passwordInput\.value = ""/);
  assert.match(styles, /\.seo-wp-connector/);
});

test("WordPress technical edits require per-change approval, stale-version checks, and a recoverable backup", () => {
  assert.match(wordpress, /CREATE TABLE IF NOT EXISTS wp_seo_change_backups/);
  assert.match(wordpress, /url\.pathname === "\/wp\/page"/);
  assert.match(wordpress, /url\.pathname === "\/wp\/technical-change"/);
  assert.match(wordpress, /input\?\.confirmed !== true/);
  assert.match(wordpress, /before_modified/);
  assert.match(wordpress, /expectedSnapshot/);
  assert.match(wordpress, /snapshotFields\.every/);
  assert.match(wordpress, /afterFieldsMatch/);
  assert.match(wordpress, /\?context=edit/);
  assert.match(wordpress, /WP_PAGE_STALE/);
  assert.match(wordpress, /INSERT INTO wp_seo_change_backups/);
  assert.match(wordpress, /url\.pathname === "\/wp\/technical-change\/rollback"/);
  assert.match(wordpress, /url\.pathname === "\/wp\/technical-changes"/);
  assert.match(wordpress, /SELECT change_id, post_type, post_id, status, applied_at, rolled_back_at/);
  assert.match(wordpress, /WP_ROLLBACK_STALE/);
  assert.match(wordpress, /status = 'rolled_back'/);
});

test("WordPress technical patch only permits bounded core page fields", () => {
  assert.match(wordpress, /const allowed = \["title", "content", "excerpt", "slug", "seoTitle", "metaDescription"\]/);
  assert.match(wordpress, /SEO_META_CANDIDATES/);
  assert.match(wordpress, /types\/" \+ restType \+ "\?context=edit/);
  assert.match(wordpress, /WP_SEO_META_UNAVAILABLE/);
  assert.match(wordpress, /seoMetaSupported/);
  assert.match(wordpress, /MAX_CONTENT/);
  assert.match(wordpress, /!\/\^\[a-z0-9\]/);
  assert.match(wordpress, /\["publish", "draft"\]\.includes\(before\.status\)/);
});

test("WordPress technical correction UI loads an existing page, previews edits, and requires explicit approval", () => {
  assert.match(html, /id="seoWordPressTechnicalPanel" hidden/);
  assert.match(html, /id="seoWordPressTargetPage"/);
  assert.match(html, /id="seoWordPressTargetType"/);
  assert.match(html, /id="seoWordPressTechnicalConfirm"/);
  assert.match(html, /id="seoWordPressTechnicalSeoTitle"/);
  assert.match(html, /id="seoWordPressTechnicalMetaDescription"/);
  assert.match(html, /id="seoWordPressSeoMetaHelp"/);
  assert.match(html, /id="seoWordPressRollbackConfirm"/);
  assert.match(html, /id="seoWordPressRollbackChange"/);
  assert.match(studio, /function loadWordPressTechnicalHistory\(\)/);
  assert.match(studio, /function loadWordPressPages\(preferredUrl = ""\)/);
  assert.match(studio, /function loadWordPressPage\(\)/);
  assert.match(studio, /function previewWordPressTechnicalChange\(\)/);
  assert.match(studio, /function applyWordPressTechnicalChange\(\)/);
  assert.match(studio, /confirmed: true, id: current\.id/);
  assert.match(studio, /function rollbackWordPressTechnicalChange\(\)/);
  assert.match(studio, /function extractSeoWordPressTechnicalPatch\(reply\)/);
  assert.match(studio, /seoWordPressTechnicalApply/);
  assert.match(styles, /seo-wp-technical-preview/);
});

test("NAVI WordPress technical patch parser accepts only a structured HTTPS target and preserves post type", () => {
  const start = studio.indexOf("function extractSeoWordPressTechnicalPatch(reply) {");
  const end = studio.indexOf("async function prepareSeoTechnicalActionForWordPress", start);
  assert.ok(start >= 0 && end > start);
  const parsePatch = vm.runInNewContext("(" + studio.slice(start, end).trim() + ")");
  const reply = [
    "خروجی آماده اعمال",
    "WP_TECHNICAL_PATCH",
    "```json",
    JSON.stringify({ targetUrl: "https://example.com/article/", type: "posts", title: "عنوان اصلاح‌شده", slug: "better-article", seoTitle: "عنوان سئوی اصلاح‌شده", metaDescription: "توضیحات متای دقیق" }),
    "```"
  ].join("\n");
  assert.deepEqual(JSON.parse(JSON.stringify(parsePatch(reply))), {
    targetUrl: "https://example.com/article/", type: "posts",
    title: "عنوان اصلاح‌شده", slug: "better-article", excerpt: "", content: "",
    seoTitle: "عنوان سئوی اصلاح‌شده", metaDescription: "توضیحات متای دقیق"
  });
  assert.equal(parsePatch(reply.replace("https://", "http://")), null);
});

test("WordPress SEO metadata writes are capability-gated and included in stale checks and rollback snapshots", () => {
  assert.match(wordpress, /supportedSeoMetaKeys/);
  assert.match(wordpress, /schema\?\.properties/);
  assert.match(wordpress, /patch\.meta = metaPatch/);
  assert.match(wordpress, /seoMeta: Object\.fromEntries/);
  assert.match(wordpress, /restoreBody\.meta = restoreMeta/);
  assert.match(wordpress, /JSON\.stringify\(expectedSnapshot\[key\] \?\? ""\)/);
  assert.match(studio, /current\.seoMeta\?\.\[key\]/);
  assert.match(studio, /verifiedPage\.seoMeta\?\.\[key\]/);
});


test("WordPress media alt text updates are image-only, owner-approved, verified, backed up, and reversible", () => {
  assert.match(wordpress, /url\.pathname === "\/wp\/media"/);
  assert.match(wordpress, /url\.pathname === "\/wp\/media-item"/);
  assert.match(wordpress, /url\.pathname === "\/wp\/media-alt-change"/);
  assert.match(wordpress, /media_type: "image"/);
  assert.match(wordpress, /WP_MEDIA_NOT_IMAGE/);
  assert.match(wordpress, /WP_MEDIA_STALE/);
  assert.match(wordpress, /WP_MEDIA_VERIFY_FAILED/);
  assert.match(wordpress, /body: \{ alt_text: altText \}/);
  assert.match(wordpress, /backup\.post_type === "media"/);
  assert.match(wordpress, /WP_MEDIA_ROLLBACK_VERIFY_FAILED/);
  assert.match(html, /id="seoWordPressMediaPanel"/);
  assert.match(html, /id="seoWordPressMediaAltText"/);
  assert.match(html, /id="seoWordPressMediaConfirm"/);
  assert.match(studio, /function loadWordPressMedia\(\)/);
  assert.match(studio, /function loadWordPressMediaItem\(\)/);
  assert.match(studio, /function applyWordPressMediaAlt\(\)/);
  assert.match(studio, /function extractSeoWordPressMediaAltPatch\(reply\)/);
  assert.match(studio, /WP_MEDIA_ALT_PATCH/);
  assert.match(studio, /prepareSeoMediaAltActionForWordPress/);
});

test("NAVI image alt patch parser requires a real image URL or positive WordPress media ID", () => {
  const start = studio.indexOf("function extractSeoWordPressMediaAltPatch(reply) {");
  const end = studio.indexOf("async function prepareSeoMediaAltActionForWordPress", start);
  assert.ok(start >= 0 && end > start);
  const parsePatch = vm.runInNewContext("(" + studio.slice(start, end).trim() + ")");
  const reply = ["WP_MEDIA_ALT_PATCH", "```json", JSON.stringify({
    sourceUrl: "https://example.com/wp-content/uploads/photo.jpg",
    altText: "تصویر نمای نزدیک محصول روی میز"
  }), "```"].join("\n");
  assert.deepEqual(JSON.parse(JSON.stringify(parsePatch(reply))), {
    mediaId: 0,
    sourceUrl: "https://example.com/wp-content/uploads/photo.jpg",
    altText: "تصویر نمای نزدیک محصول روی میز"
  });
  assert.equal(parsePatch(reply.replace("https://", "http://")), null);
  assert.equal(parsePatch("WP_MEDIA_ALT_PATCH {\"sourceUrl\":\"not-a-url\",\"altText\":\"alt\"}"), null);
});
