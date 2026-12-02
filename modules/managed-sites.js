// Multi-site workspaces for NAVI: verified ownership, isolated audit history, read-only crawling.
import { json } from "./shared.js";
import { ALLOWED_ORIGIN } from "./config.js";
import { authorizeNaviRequest } from "./navi-auth.js";
import { discoverSite } from "./seo.js";

const fail = (message, status, corsOrigin, code) =>
  json({ success: false, error: message, ...(code ? { code } : {}) }, status, corsOrigin);

function normalizeManagedUrl(input) {
  let url;
  try { url = new URL(String(input || "").trim()); } catch { return null; }
  const host = url.hostname.toLowerCase();
        const ip = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(":");
  if (url.protocol !== "https:" || url.username || url.password || ip ||
      !host.includes(".") || host === "localhost" || host.endsWith(".localhost") ||
      host.endsWith(".local") || host.endsWith(".internal") ||
      (url.port && url.port !== "443")) return null;
  url.hash = "";
  url.search = "";
  url.hostname = host;
  url.pathname = url.pathname.replace(/\/{2,}/g, "/").replace(/\/$/, "") || "/";
  return url;
}

function encodeBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function tokenHash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return encodeBase64Url(new Uint8Array(digest));
}

async function ensureSchema(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS navi_managed_sites (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      site_url TEXT NOT NULL,
      host TEXT NOT NULL,
      verification_token_hash TEXT NOT NULL,
      verified_at TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(owner_id, site_url)
    )
  `).run();
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS navi_managed_site_audits (
      id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL REFERENCES navi_managed_sites(id) ON DELETE CASCADE,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      checked_at TEXT NOT NULL,
      pages_count INTEGER NOT NULL DEFAULT 0,
      findings_count INTEGER NOT NULL DEFAULT 0,
      audit_json TEXT NOT NULL
    )
  `).run();
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS navi_seo_workspaces_v1 (
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      site_host TEXT NOT NULL,
      site_url TEXT NOT NULL,
      workspace_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (owner_id, site_host)
    )
  `).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_navi_managed_sites_owner ON navi_managed_sites(owner_id, updated_at)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_navi_managed_site_audits_site ON navi_managed_site_audits(owner_id, site_id, checked_at)").run();
}

function safeSiteRow(row) {
  return {
    id: row.id, label: row.label, siteUrl: row.site_url, host: row.host,
    status: row.status, verifiedAt: row.verified_at || null,
    createdAt: row.created_at, updatedAt: row.updated_at
  };
}

async function getOwnedSite(db, ownerId, siteId) {
  return db.prepare("SELECT * FROM navi_managed_sites WHERE id = ? AND owner_id = ? LIMIT 1")
    .bind(siteId, ownerId).first();
}

async function verifyOwnership(site, token) {
  if (typeof token !== "string" || token.length < 24 || token.length > 160) return false;
  if (await tokenHash(token) !== site.verification_token_hash) return false;
  const verificationUrl = new URL("/.well-known/nava-site-verification/" + encodeURIComponent(token), site.site_url);
  let response;
  try {
    response = await fetch(verificationUrl.href, {
      method: "GET", redirect: "manual", signal: AbortSignal.timeout(7000),
      headers: { Accept: "text/plain" }
    });
  } catch { return false; }
  if (response.status !== 200 || response.url && new URL(response.url).origin !== verificationUrl.origin) return false;
  const contentType = response.headers.get("content-type") || "";
  if (!/^text\/plain(?:;|$)/i.test(contentType)) return false;
  const body = await response.text().catch(() => "");
  return body.trim() === token;
}

export async function handleManagedSitesRoute({ request, origin, corsOrigin, env }) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/managed-sites")) return null;
  if (origin !== ALLOWED_ORIGIN) return fail("مبدأ درخواست مجاز نیست.", 403, corsOrigin);
  if (!["GET", "POST", "PUT", "DELETE"].includes(request.method)) return fail("روش درخواست پشتیبانی نمی‌شود.", 405, corsOrigin);
  const auth = await authorizeNaviRequest(request, env);
  if (!auth.valid) return fail(auth.error || "ابتدا وارد حساب NAVI شو.", auth.status || 401, corsOrigin);
  const db = env.NAVA_DB;
  if (!db) return fail("پایگاه داده فضای سایت‌ها در دسترس نیست.", 503, corsOrigin);
  try { await ensureSchema(db); }
  catch { return fail("ساختار فضای مدیریت سایت آماده نشد.", 503, corsOrigin, "MANAGED_SITES_SCHEMA_NOT_READY"); }

  const ownerId = auth.user.id;
  const segments = url.pathname.split("/").filter(Boolean);
  try {
    if (url.pathname === "/managed-sites/seo-workspace" && ["GET", "PUT", "DELETE"].includes(request.method)) {
      const rawSite = ["GET", "DELETE"].includes(request.method)
        ? url.searchParams.get("site")
        : (await request.clone().json().catch(() => ({}))).site;
      let parsedSite = null;
      let host = "";
      if (rawSite) {
        try { parsedSite = new URL(String(rawSite)); }
        catch { return fail("نشانی سایت برای بازیابی حافظه معتبر نیست.", 400, corsOrigin, "SEO_WORKSPACE_SITE_INVALID"); }
        host = parsedSite.hostname.toLowerCase();
        const ip = /^\\d{1,3}(?:\\.\\d{1,3}){3}$/.test(host) || host.includes(":");
        if (!["http:", "https:"].includes(parsedSite.protocol) || parsedSite.username || parsedSite.password ||
            !host.includes(".") || ip || host === "localhost" || host.endsWith(".localhost") ||
            host.endsWith(".local") || host.endsWith(".internal") ||
            (parsedSite.port && !["80", "443"].includes(parsedSite.port))) {
          return fail("دامنه سایت برای حافظه سئو مجاز نیست.", 400, corsOrigin, "SEO_WORKSPACE_SITE_INVALID");
        }
      } else if (["PUT", "DELETE"].includes(request.method)) {
        return fail("برای ذخیره یا پاک‌سازی حافظه، نشانی سایت الزامی است.", 400, corsOrigin, "SEO_WORKSPACE_SITE_REQUIRED");
      }

      if (request.method === "DELETE") {
        const result = await db.prepare(
          "DELETE FROM navi_seo_workspaces_v1 WHERE owner_id = ? AND site_host = ?"
        ).bind(ownerId, host).run();
        return json({
          success: true,
          deleted: Number(result?.meta?.changes || 0) > 0,
          siteHost: host
        }, 200, corsOrigin);
      }

      if (request.method === "GET") {
        const row = host
          ? await db.prepare("SELECT workspace_json, site_url, updated_at FROM navi_seo_workspaces_v1 WHERE owner_id = ? AND site_host = ? LIMIT 1")
              .bind(ownerId, host).first()
          : await db.prepare("SELECT workspace_json, site_url, updated_at FROM navi_seo_workspaces_v1 WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 1")
              .bind(ownerId).first();
        let workspace = null;
        try { workspace = row ? JSON.parse(row.workspace_json) : null; } catch {}
        return json({
          success: true,
          workspace,
          siteUrl: row?.site_url || null,
          updatedAt: row?.updated_at || null
        }, 200, corsOrigin);
      }

      const input = await request.json().catch(() => null);
      if (!input || !input.workspace || typeof input.workspace !== "object" || Array.isArray(input.workspace)) {
        return fail("ساختار حافظه سئو معتبر نیست.", 400, corsOrigin, "SEO_WORKSPACE_INVALID");
      }
      const workspaceJson = JSON.stringify(input.workspace);
      if (workspaceJson.length > 180000) return fail("حجم حافظه این سایت از حد مجاز بیشتر است.", 413, corsOrigin, "SEO_WORKSPACE_TOO_LARGE");
      const now = new Date().toISOString();
      await db.prepare(`
        INSERT INTO navi_seo_workspaces_v1 (owner_id, site_host, site_url, workspace_json, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(owner_id, site_host) DO UPDATE SET
          site_url = excluded.site_url, workspace_json = excluded.workspace_json, updated_at = excluded.updated_at
      `).bind(ownerId, host, parsedSite.origin, workspaceJson, now, now).run();
      return json({ success: true, updatedAt: now, siteHost: host }, 200, corsOrigin);
    }
    if (url.pathname === "/managed-sites" && request.method === "GET") {
      const result = await db.prepare(
        "SELECT id, label, site_url, host, status, verified_at, created_at, updated_at FROM navi_managed_sites WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 100"
      ).bind(ownerId).all();
      return json({ success: true, sites: (result.results || []).map(safeSiteRow) }, 200, corsOrigin);
    }

    if (url.pathname === "/managed-sites" && request.method === "POST") {
      let input;
      try { input = await request.json(); } catch { return fail("اطلاعات سایت قابل‌خواندن نیست.", 400, corsOrigin); }
      const siteUrl = normalizeManagedUrl(input?.url);
      if (!siteUrl) return fail("برای ثبت سایت، نشانی کامل HTTPS با دامنه عمومی وارد کن.", 400, corsOrigin, "MANAGED_SITE_URL_INVALID");
      const label = String(input?.label || siteUrl.hostname).trim().slice(0, 100) || siteUrl.hostname;
      const id = crypto.randomUUID();
      const token = encodeBase64Url(crypto.getRandomValues(new Uint8Array(32)));
      const now = new Date().toISOString();
      try {
        await db.prepare(`
          INSERT INTO navi_managed_sites
          (id, owner_id, label, site_url, host, verification_token_hash, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)
        `).bind(id, ownerId, label, siteUrl.href, siteUrl.hostname, await tokenHash(token), now, now).run();
      } catch (error) {
        if (/UNIQUE|constraint/i.test(String(error?.message || ""))) return fail("این سایت قبلاً به فضای مدیریت تو اضافه شده است.", 409, corsOrigin, "MANAGED_SITE_EXISTS");
        throw error;
      }
      return json({
        success: true, site: { id, label, siteUrl: siteUrl.href, host: siteUrl.hostname, status: "pending" },
        verification: {
          method: "https-well-known-file",
          path: "/.well-known/nava-site-verification/" + token,
          expectedContent: token,
          instruction: "فایل متنی را دقیقاً در مسیر اعلام‌شده روی همان دامنه قرار بده؛ سپس دکمه بررسی مالکیت را بزن.",
          token
        }
      }, 201, corsOrigin);
    }

    if (segments.length === 3 && segments[0] === "managed-sites" && segments[2] === "verify" && request.method === "POST") {
      const site = await getOwnedSite(db, ownerId, segments[1]);
      if (!site) return fail("سایت در فضای مدیریت تو پیدا نشد.", 404, corsOrigin);
      let input;
      try { input = await request.json(); } catch { return fail("توکن تأیید معتبر نیست.", 400, corsOrigin); }
      const verified = await verifyOwnership(site, input?.token);
      if (!verified) return fail("فایل تأیید مالکیت پیدا نشد یا محتوای آن دقیقاً مطابق توکن نیست.", 422, corsOrigin, "MANAGED_SITE_VERIFICATION_FAILED");
      const now = new Date().toISOString();
      await db.prepare("UPDATE navi_managed_sites SET status = 'verified', verified_at = ?, updated_at = ? WHERE id = ? AND owner_id = ?")
        .bind(now, now, site.id, ownerId).run();
      const updated = await getOwnedSite(db, ownerId, site.id);
      return json({ success: true, site: safeSiteRow(updated) }, 200, corsOrigin);
    }

    if (segments.length === 3 && segments[0] === "managed-sites" && segments[2] === "scan" && request.method === "POST") {
      const site = await getOwnedSite(db, ownerId, segments[1]);
      if (!site) return fail("سایت در فضای مدیریت تو پیدا نشد.", 404, corsOrigin);
      if (site.status !== "verified") return fail("برای بررسی کامل، ابتدا مالکیت دامنه را تأیید کن.", 403, corsOrigin, "MANAGED_SITE_NOT_VERIFIED");
      let input = {};
      try { input = await request.json(); } catch {}
      const audit = await discoverSite({ url: site.site_url, maxPages: input?.maxPages });
      const pages = audit.discovery?.pages || [];
      const findings = pages.reduce((sum, page) => sum + (page.findings || []).length, 0) +
        (audit.discovery?.siteFindings || []).length;
      const id = crypto.randomUUID();
      const checkedAt = audit.checkedAt || new Date().toISOString();
      await db.prepare(`
        INSERT INTO navi_managed_site_audits
        (id, site_id, owner_id, checked_at, pages_count, findings_count, audit_json)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).bind(id, site.id, ownerId, checkedAt, pages.length, findings, JSON.stringify(audit)).run();
      return json({ success: true, auditId: id, audit }, 200, corsOrigin);
    }

    if (segments.length === 4 && segments[0] === "managed-sites" && segments[2] === "audits" && segments[3] === "latest" && request.method === "GET") {
      const site = await getOwnedSite(db, ownerId, segments[1]);
      if (!site) return fail("سایت در فضای مدیریت تو پیدا نشد.", 404, corsOrigin);
      const row = await db.prepare(
        "SELECT id, checked_at, pages_count, findings_count, audit_json FROM navi_managed_site_audits WHERE site_id = ? AND owner_id = ? ORDER BY checked_at DESC LIMIT 1"
      ).bind(site.id, ownerId).first();
      if (!row) return json({ success: true, audit: null }, 200, corsOrigin);
      let audit = null;
      try { audit = JSON.parse(row.audit_json); } catch {}
      return json({ success: true, auditId: row.id, checkedAt: row.checked_at, pagesCount: row.pages_count, findingsCount: row.findings_count, audit }, 200, corsOrigin);
    }

    if (segments.length === 2 && segments[0] === "managed-sites" && request.method === "DELETE") {
      const result = await db.prepare("DELETE FROM navi_managed_sites WHERE id = ? AND owner_id = ?")
        .bind(segments[1], ownerId).run();
      if (!result.meta?.changes) return fail("سایت در فضای مدیریت تو پیدا نشد.", 404, corsOrigin);
      return json({ success: true }, 200, corsOrigin);
    }
    return fail("مسیر مدیریت سایت پیدا نشد.", 404, corsOrigin);
  } catch (error) {
    const code = String(error?.message || "");
    if (code === "URL_BLOCKED") return fail("نشانی سایت به مسیر غیرمجاز منتقل شد یا دسترسی عمومی ندارد.", 422, corsOrigin, code);
    if (code === "ROBOTS_DISALLOW") return fail("طبق robots.txt اجازه بررسی صفحه اصلی وجود ندارد.", 422, corsOrigin, code);
    if (code === "PAGE_TOO_LARGE") return fail("حجم صفحه یا نقشه سایت از حد مجاز بیشتر است.", 422, corsOrigin, code);
    if (code.startsWith("HTTP_")) return fail("سایت پاسخ خطای HTTP " + code.slice(5) + " برگرداند.", 422, corsOrigin, code);
    return fail("عملیات مدیریت سایت انجام نشد؛ دوباره تلاش کن.", 500, corsOrigin, "MANAGED_SITE_OPERATION_FAILED");
  }
}
