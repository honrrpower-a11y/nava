// Google Search Console OAuth integration for NAVA.
// Refresh tokens are encrypted at rest; OAuth state is one-time and bound to a NAVI user.
import { json } from "./shared.js";
import { ALLOWED_ORIGIN } from "./config.js";
import { authorizeNaviRequest } from "./navi-auth.js";

const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GOOGLE_API = "https://www.googleapis.com/webmasters/v3";
const MAX_ROWS = 5000;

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
async function digest(value) {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}
function randomState() {
  return b64url(crypto.getRandomValues(new Uint8Array(32)));
}
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function redirectResult(result, env) {
  const appUrl = env.NAVA_APP_URL || (ALLOWED_ORIGIN + "/nava/");
  return Response.redirect(new URL("?gsc=" + encodeURIComponent(result), appUrl).href, 302);
}
function credentials(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GSC_TOKEN_ENCRYPTION_KEY && env.GSC_REDIRECT_URI && env.NAVA_APP_URL && env.NAVI_SESSION_SECRET);
}
async function encryptionKey(env) {
  const raw = fromB64url(env.GSC_TOKEN_ENCRYPTION_KEY);
  if (raw.length !== 32) throw new Error("GSC_ENCRYPTION_KEY_INVALID");
  return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
async function encryptToken(token, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await encryptionKey(env);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(token));
  return { ciphertext: b64url(new Uint8Array(encrypted)), iv: b64url(iv) };
}
async function decryptToken(row, env) {
  const key = await encryptionKey(env);
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64url(row.token_iv) }, key, fromB64url(row.token_ciphertext)
  );
  return new TextDecoder().decode(decrypted);
}
async function getConnection(db, ownerId) {
  return db.prepare(
    "SELECT owner_id, token_ciphertext, token_iv, scopes, property_url, connected_at, updated_at, last_synced_at FROM gsc_connections WHERE owner_id = ? LIMIT 1"
  ).bind(ownerId).first();
}
async function accessTokenFor(row, env) {
  const refreshToken = await decryptToken(row, env);
  const response = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: "refresh_token"
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    if (data.error === "invalid_grant") throw new Error("GSC_REAUTH_REQUIRED");
    throw new Error("GSC_TOKEN_REFRESH_FAILED");
  }
  return data.access_token;
}
async function googleJson(url, accessToken, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: "Bearer " + accessToken,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("GSC_GOOGLE_ACCESS_DENIED");
    throw new Error("GSC_GOOGLE_API_FAILED");
  }
  return data;
}
async function listSites(accessToken) {
  const data = await googleJson(GOOGLE_API + "/sites", accessToken);
  return (Array.isArray(data.siteEntry) ? data.siteEntry : []).map(site => ({
    siteUrl: String(site.siteUrl || ""),
    permissionLevel: String(site.permissionLevel || "")
  })).filter(site => site.siteUrl);
}
async function requireAuth(request, env, origin, corsOrigin) {
  if (origin !== ALLOWED_ORIGIN) return { response: fail("مبدأ درخواست مجاز نیست.", 403, corsOrigin) };
  if (!env.NAVA_DB) return { response: fail("دیتابیس اتصال گوگل در دسترس نیست.", 503, corsOrigin) };
  const auth = await authorizeNaviRequest(request, env);
  if (!auth.valid) return { response: fail(auth.error || "ابتدا وارد حساب NAVA شو.", auth.status || 401, corsOrigin, "NAVI_AUTH_REQUIRED") };
  return { user: auth.user };
}
function mapRows(rows, dimension) {
  return (Array.isArray(rows) ? rows : []).map(row => ({
    term: String(Array.isArray(row.keys) ? row.keys[0] || "" : ""),
    clicks: Number(row.clicks || 0),
    impressions: Number(row.impressions || 0),
    ctr: Number(row.ctr || 0),
    position: Number(row.position || 0),
    dimension
  })).filter(row => row.term);
}
async function queryDimension(siteUrl, accessToken, startDate, endDate, dimension) {
  const endpoint = GOOGLE_API + "/sites/" + encodeURIComponent(siteUrl) + "/searchAnalytics/query";
  const data = await googleJson(endpoint, accessToken, {
    method: "POST",
    body: JSON.stringify({
      startDate, endDate, dimensions: [dimension], rowLimit: MAX_ROWS, dataState: "final"
    })
  });
  return mapRows(data.rows, dimension);
}
async function queryTotals(siteUrl, accessToken, startDate, endDate) {
  const endpoint = GOOGLE_API + "/sites/" + encodeURIComponent(siteUrl) + "/searchAnalytics/query";
  const data = await googleJson(endpoint, accessToken, {
    method: "POST",
    body: JSON.stringify({ startDate, endDate, rowLimit: 1, dataState: "final" })
  });
  const row = Array.isArray(data.rows) ? data.rows[0] || {} : {};
  return {
    clicks: Number(row.clicks || 0),
    impressions: Number(row.impressions || 0),
    ctr: Number(row.ctr || 0),
    position: Number.isFinite(Number(row.position)) ? Number(row.position) : null
  };
}

export async function handleGscRoute({ request, env, origin, corsOrigin }) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith("/gsc/")) return null;

  // Google redirects here without the NAVA frontend Origin header. State is one-time,
  // random, stored hashed in D1, and bound to the initiating authenticated account.
  if (path === "/gsc/callback" && request.method === "GET") {
    if (!credentials(env) || !env.NAVA_DB) return redirectResult("setup-required", env);
    const googleError = url.searchParams.get("error");
    if (googleError) return redirectResult("cancelled", env);
    const code = url.searchParams.get("code") || "";
    const state = url.searchParams.get("state") || "";
    if (!code || !/^[A-Za-z0-9_-]{40,80}$/.test(state)) return redirectResult("invalid-state", env);
    try {
      const stateHash = await digest(state);
      const stateRow = await env.NAVA_DB.prepare(
        "DELETE FROM gsc_oauth_states WHERE state_hash = ? AND expires_at > ? RETURNING owner_id"
      ).bind(stateHash, Math.floor(Date.now() / 1000)).first();
      if (!stateRow?.owner_id) return redirectResult("expired-state", env);
      const redirectUri = env.GSC_REDIRECT_URI;
      const tokenResponse = await fetch(GOOGLE_TOKEN, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: redirectUri, grant_type: "authorization_code"
        })
      });
      const tokenData = await tokenResponse.json().catch(() => ({}));
      if (!tokenResponse.ok || !tokenData.refresh_token) return redirectResult("token-exchange-failed", env);
      if (typeof tokenData.scope === "string" && !tokenData.scope.split(/\s+/).includes(SCOPE)) return redirectResult("scope-not-granted", env);
      const encrypted = await encryptToken(tokenData.refresh_token, env);
      const now = new Date().toISOString();
      await env.NAVA_DB.prepare(
        "INSERT INTO gsc_connections (owner_id, token_ciphertext, token_iv, scopes, property_url, connected_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?) ON CONFLICT(owner_id) DO UPDATE SET token_ciphertext=excluded.token_ciphertext, token_iv=excluded.token_iv, scopes=excluded.scopes, property_url=NULL, connected_at=excluded.connected_at, updated_at=excluded.updated_at, last_synced_at=NULL"
      ).bind(stateRow.owner_id, encrypted.ciphertext, encrypted.iv, SCOPE, now, now).run();
      return redirectResult("connected", env);
    } catch {
      return redirectResult("connection-failed", env);
    }
  }

  if (!["GET", "POST", "DELETE"].includes(request.method)) return fail("روش درخواست پشتیبانی نمی‌شود.", 405, corsOrigin);
  const authResult = await requireAuth(request, env, origin, corsOrigin);
  if (authResult.response) return authResult.response;
  const ownerId = authResult.user.id;
  const db = env.NAVA_DB;

  if (path === "/gsc/connect" && request.method === "POST") {
    if (!credentials(env)) return fail("اتصال مستقیم هنوز تنظیم نشده است؛ اطلاعات OAuth گوگل باید در تنظیمات امن Worker ثبت شود.", 503, corsOrigin, "GSC_SETUP_REQUIRED");
    const state = randomState();
    const stateHash = await digest(state);
    const expires = Math.floor(Date.now() / 1000) + 600;
    try {
      await db.prepare("DELETE FROM gsc_oauth_states WHERE expires_at <= ?").bind(Math.floor(Date.now() / 1000)).run();
      await db.prepare(
        "INSERT INTO gsc_oauth_states (state_hash, owner_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
      ).bind(stateHash, ownerId, expires, new Date().toISOString()).run();
    } catch {
      return fail("پایگاه داده اتصال گوگل هنوز آماده نشده است؛ کمی بعد دوباره تلاش کن.", 503, corsOrigin, "GSC_SCHEMA_NOT_READY");
    }
    const redirectUri = env.GSC_REDIRECT_URI;
    const authUrl = new URL(GOOGLE_AUTH);
    authUrl.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: "code",
      scope: SCOPE, access_type: "offline", prompt: "consent", include_granted_scopes: "true", state
    }).toString();
    return json({ success: true, authorizationUrl: authUrl.href }, 200, corsOrigin);
  }

  if (path === "/gsc/status" && request.method === "GET") {
    try {
      const row = await getConnection(db, ownerId);
      return json({
        success: true, configured: credentials(env), connected: Boolean(row),
        propertyUrl: row?.property_url || null, connectedAt: row?.connected_at || null,
        lastSyncedAt: row?.last_synced_at || null
      }, 200, corsOrigin);
    } catch {
      return fail("پایگاه داده اتصال مستقیم هنوز آماده نشده است؛ پس از تکمیل مهاجرت، صفحه را دوباره بارگذاری کن.", 503, corsOrigin, "GSC_SCHEMA_NOT_READY");
    }
  }

  if (path === "/gsc/sites" && request.method === "GET") {
    const row = await getConnection(db, ownerId);
    if (!row) return fail("ابتدا حساب گوگل را متصل کن.", 409, corsOrigin, "GSC_NOT_CONNECTED");
    try {
      const token = await accessTokenFor(row, env);
      return json({ success: true, sites: await listSites(token), selectedSite: row.property_url || null }, 200, corsOrigin);
    } catch (error) {
      return fail(error.message === "GSC_REAUTH_REQUIRED" ? "دسترسی گوگل منقضی شده است؛ دوباره حساب را متصل کن." : "دریافت فهرست سایت‌های گوگل انجام نشد.", 401, corsOrigin, error.message);
    }
  }

  if (path === "/gsc/select" && request.method === "POST") {
    let input;
    try { input = await request.json(); } catch { return fail("انتخاب سایت معتبر نیست.", 400, corsOrigin); }
    const siteUrl = String(input?.siteUrl || "").trim().slice(0, 500);
    if (!siteUrl || !/^(?:https?:\/\/[^\s]+|sc-domain:[a-z0-9.-]+)$/i.test(siteUrl)) return fail("نشانی Property معتبر نیست.", 400, corsOrigin);
    const row = await getConnection(db, ownerId);
    if (!row) return fail("ابتدا حساب گوگل را متصل کن.", 409, corsOrigin);
    try {
      const token = await accessTokenFor(row, env);
      const sites = await listSites(token);
      if (!sites.some(site => site.siteUrl === siteUrl)) return fail("این سایت در حساب گوگل متصل‌شده قابل دسترسی نیست.", 403, corsOrigin);
      await db.prepare("UPDATE gsc_connections SET property_url = ?, updated_at = ? WHERE owner_id = ?")
        .bind(siteUrl, new Date().toISOString(), ownerId).run();
      return json({ success: true, propertyUrl: siteUrl }, 200, corsOrigin);
    } catch {
      return fail("انتخاب سایت از سرچ کنسول انجام نشد.", 502, corsOrigin);
    }
  }

  if (path === "/gsc/report" && request.method === "POST") {
    let input;
    try { input = await request.json(); } catch { return fail("بازه گزارش معتبر نیست.", 400, corsOrigin); }
    const startDate = String(input?.startDate || "");
    const endDate = String(input?.endDate || "");
    if (!validDate(startDate) || !validDate(endDate) || startDate > endDate || endDate > new Date().toISOString().slice(0, 10)) return fail("بازه زمانی گزارش معتبر نیست.", 400, corsOrigin);
    const earliestAllowed = new Date(endDate + "T00:00:00Z");
    earliestAllowed.setUTCMonth(earliestAllowed.getUTCMonth() - 16);
    if (startDate < earliestAllowed.toISOString().slice(0, 10)) return fail("بازه گزارش نمی‌تواند بیش از ۱۶ ماه باشد.", 400, corsOrigin);
    const row = await getConnection(db, ownerId);
    if (!row?.property_url) return fail("ابتدا سایت موردنظر را از فهرست سرچ کنسول انتخاب کن.", 409, corsOrigin);
    try {
      const token = await accessTokenFor(row, env);
      const [totals, queries, pages, devices] = await Promise.all([
        queryTotals(row.property_url, token, startDate, endDate),
        queryDimension(row.property_url, token, startDate, endDate, "query"),
        queryDimension(row.property_url, token, startDate, endDate, "page"),
        queryDimension(row.property_url, token, startDate, endDate, "device")
      ]);
      const syncedAt = new Date().toISOString();
      await db.prepare("UPDATE gsc_connections SET last_synced_at = ?, updated_at = ? WHERE owner_id = ?")
        .bind(syncedAt, syncedAt, ownerId).run();
      return json({ success: true, propertyUrl: row.property_url, startDate, endDate, syncedAt, totals, queries, pages, devices }, 200, corsOrigin);
    } catch (error) {
      const message = error.message === "GSC_REAUTH_REQUIRED" ? "دسترسی گوگل منقضی شده است؛ حساب را دوباره متصل کن."
        : error.message === "GSC_GOOGLE_ACCESS_DENIED" ? "حساب گوگل به این سایت دسترسی لازم را ندارد."
        : "دریافت گزارش از Google Search Console ناموفق بود.";
      return fail(message, 502, corsOrigin, error.message);
    }
  }

  if (path === "/gsc/connection" && request.method === "DELETE") {
    const row = await getConnection(db, ownerId);
    if (row) {
      try {
        const token = await decryptToken(row, env);
        await fetch("https://oauth2.googleapis.com/revoke", {
          method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ token })
        });
      } catch { /* Delete local credentials even if Google's revoke endpoint is unavailable. */ }
    }
    await db.prepare("DELETE FROM gsc_connections WHERE owner_id = ?").bind(ownerId).run();
    await db.prepare("DELETE FROM gsc_oauth_states WHERE owner_id = ?").bind(ownerId).run();
    return json({ success: true, connected: false }, 200, corsOrigin);
  }

  return fail("مسیر اتصال سرچ کنسول پیدا نشد.", 404, corsOrigin);
}
