import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handleGscRoute } from "../modules/google-search-console.js";

const ORIGIN = "https://honrrpower-a11y.github.io";

test("GSC router ignores unrelated paths", async () => {
  const response = await handleGscRoute({
    request: new Request("https://worker.example/status"),
    env: {}, origin: "", corsOrigin: "null"
  });
  assert.equal(response, null);
});

test("OAuth callback never accepts a callback without configured credentials", async () => {
  const response = await handleGscRoute({
    request: new Request("https://api.example.com/gsc/callback?code=x&state=abc"),
    env: {}, origin: "", corsOrigin: "null"
  });
  assert.equal(response.status, 302);
  assert.match(response.headers.get("location"), /gsc=setup-required/);
});

test("GSC status is protected by a valid NAVA session", async () => {
  const response = await handleGscRoute({
    request: new Request("https://api.example.com/gsc/status", {
      headers: { Origin: ORIGIN }
    }),
    env: { NAVI_SESSION_SECRET: "test-session-secret", NAVA_DB: {} },
    origin: ORIGIN, corsOrigin: ORIGIN
  });
  assert.equal(response.status, 401);
  const body = await response.json();
  assert.equal(body.success, false);
  assert.equal(body.code, "NAVI_AUTH_REQUIRED");
});

test("Search Console integration uses least-privilege scope and encrypted per-user token storage", () => {
  const source = readFileSync(new URL("../modules/google-search-console.js", import.meta.url), "utf8");
  const migration = readFileSync(new URL("../migrations/navi-production-reconcile/0013_google_search_console_oauth.sql", import.meta.url), "utf8");
  assert.match(source, /webmasters\.readonly/);
  assert.match(source, /AES-GCM/);
  assert.match(source, /token_ciphertext/);
  assert.match(source, /owner_id = \?/);
  assert.match(source, /DELETE FROM gsc_oauth_states WHERE state_hash = \? AND expires_at > \? RETURNING owner_id/);
  assert.match(source, /https:\/\/oauth2\.googleapis\.com\/revoke/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS gsc_connections/);
  assert.match(migration, /owner_id TEXT PRIMARY KEY REFERENCES users\(id\)/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS gsc_oauth_states/);
});

test("direct Search Console controls expose connect, site selection, sync and disconnect", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const studio = readFileSync(new URL("../seo-studio.js", import.meta.url), "utf8");
  for (const id of ["seoSearchConsoleConnect", "seoSearchConsoleDisconnect", "seoSearchConsoleProperty", "seoSearchConsoleSync"]) {
    assert.ok(html.includes('id="' + id + '"'), id + " control must exist");
  }
  for (const path of ["/gsc/connect", "/gsc/status", "/gsc/sites", "/gsc/select", "/gsc/report", "/gsc/connection"]) {
    assert.ok(studio.includes(path), path + " API route must be wired");
  }
  assert.match(studio, /normalizeGscApiReport/);
  assert.match(studio, /اتصال مستقیم و مجاز API گوگل/);
  assert.match(html, /privacy\.html/);
});


test("GSC OAuth, property selection, analytics report and disconnect complete against mocked Google endpoints", async () => {
  const { createNaviSession } = await import("../modules/navi-auth.js");
  const ownerId = "owner";
  const sessionSecret = "gsc-integration-test-session-secret";
  const session = await createNaviSession(sessionSecret, { id: ownerId, role: "owner" });
  const encryptionKey = Buffer.from("0123456789abcdef0123456789abcdef").toString("base64url");
  const stateRows = new Map();
  let connection = null;
  let revokedToken = "";
  const db = {
    prepare(sql) {
      let values = [];
      const statement = {
        bind(...args) { values = args; return statement; },
        async first() {
          if (sql.includes("FROM users WHERE id = ?")) {
            return { id: ownerId, display_name: "Owner", role: "owner", status: "active" };
          }
          if (sql.includes("FROM gsc_connections WHERE owner_id = ?")) {
            return connection?.owner_id === values[0] ? { ...connection } : null;
          }
          if (sql.includes("DELETE FROM gsc_oauth_states") && sql.includes("RETURNING owner_id")) {
            const row = stateRows.get(values[0]);
            if (!row || row.expires_at <= values[1]) return null;
            stateRows.delete(values[0]);
            return { owner_id: row.owner_id };
          }
          return null;
        },
        async run() {
          if (sql.includes("DELETE FROM gsc_oauth_states WHERE expires_at")) {
            for (const [key, row] of stateRows) if (row.expires_at <= values[0]) stateRows.delete(key);
          } else if (sql.includes("INSERT INTO gsc_oauth_states")) {
            stateRows.set(values[0], { owner_id: values[1], expires_at: values[2] });
          } else if (sql.includes("INSERT INTO gsc_connections")) {
            connection = {
              owner_id: values[0], token_ciphertext: values[1], token_iv: values[2],
              scopes: values[3], property_url: null, connected_at: values[4], updated_at: values[5],
              last_synced_at: null
            };
          } else if (sql.includes("UPDATE gsc_connections SET property_url")) {
            connection.property_url = values[0];
            connection.updated_at = values[1];
          } else if (sql.includes("UPDATE gsc_connections SET last_synced_at")) {
            connection.last_synced_at = values[0];
            connection.updated_at = values[1];
          } else if (sql.includes("DELETE FROM gsc_connections")) {
            connection = null;
          } else if (sql.includes("DELETE FROM gsc_oauth_states WHERE owner_id")) {
            for (const [key, row] of stateRows) if (row.owner_id === values[0]) stateRows.delete(key);
          }
          return { meta: { changes: 1 } };
        }
      };
      return statement;
    }
  };
  const env = {
    NAVA_DB: db,
    NAVI_SESSION_SECRET: sessionSecret,
    GOOGLE_CLIENT_ID: "test-client.apps.googleusercontent.com",
    GOOGLE_CLIENT_SECRET: "test-client-secret",
    GSC_TOKEN_ENCRYPTION_KEY: encryptionKey,
    GSC_REDIRECT_URI: "https://api.example.com/gsc/callback",
    NAVA_APP_URL: "https://honrrpower-a11y.github.io/nava/"
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url === "https://oauth2.googleapis.com/token") {
      const form = new URLSearchParams(init.body || "");
      if (form.get("grant_type") === "authorization_code") {
        return Response.json({ refresh_token: "mock-refresh-token", scope: "https://www.googleapis.com/auth/webmasters.readonly" });
      }
      return Response.json({ access_token: "mock-access-token", expires_in: 3600 });
    }
    if (url === "https://www.googleapis.com/webmasters/v3/sites") {
      return Response.json({ siteEntry: [{ siteUrl: "https://example.com/", permissionLevel: "siteOwner" }] });
    }
    if (url.includes("/searchAnalytics/query")) {
      const body = JSON.parse(init.body || "{}");
      const row = { keys: body.dimensions ? [body.dimensions[0] === "query" ? "nava seo" : body.dimensions[0] === "page" ? "https://example.com/" : "DESKTOP"] : [], clicks: 42, impressions: 420, ctr: 0.1, position: 5.2 };
      return Response.json({ rows: [row] });
    }
    if (url === "https://oauth2.googleapis.com/revoke") {
      revokedToken = new URLSearchParams(init.body || "").get("token") || "";
      return new Response(null, { status: 200 });
    }
    throw new Error("Unexpected mocked Google request: " + url);
  };

  const route = async (path, method = "GET", body = null, includeOrigin = true) => handleGscRoute({
    request: new Request("https://api.example.com" + path, {
      method,
      headers: {
        ...(includeOrigin ? { Origin: ORIGIN } : {}),
        ...(method !== "GET" ? { "Content-Type": "application/json" } : {}),
        Authorization: "Bearer " + session
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    }),
    env, origin: includeOrigin ? ORIGIN : "", corsOrigin: includeOrigin ? ORIGIN : "null"
  });

  try {
    const connect = await route("/gsc/connect", "POST");
    assert.equal(connect.status, 200);
    const authorizationUrl = new URL((await connect.json()).authorizationUrl);
    assert.equal(authorizationUrl.searchParams.get("scope"), "https://www.googleapis.com/auth/webmasters.readonly");
    const state = authorizationUrl.searchParams.get("state");
    assert.ok(state && state.length >= 40);

    const callback = await handleGscRoute({
      request: new Request("https://api.example.com/gsc/callback?code=mock-code&state=" + encodeURIComponent(state)),
      env, origin: "", corsOrigin: "null"
    });
    assert.equal(callback.status, 302);
    assert.match(callback.headers.get("location"), /gsc=connected/);
    assert.ok(connection?.token_ciphertext);
    assert.notEqual(connection.token_ciphertext, "mock-refresh-token");
    assert.equal(stateRows.size, 0, "OAuth state must be consumed exactly once.");

    const status = await route("/gsc/status");
    const statusBody = await status.json();
    assert.equal(status.status, 200);
    assert.equal(statusBody.connected, true);
    assert.equal(statusBody.configured, true);

    const sites = await route("/gsc/sites");
    assert.deepEqual((await sites.json()).sites.map(site => site.siteUrl), ["https://example.com/"]);

    const selected = await route("/gsc/select", "POST", { siteUrl: "https://example.com/" });
    assert.equal(selected.status, 200);
    assert.equal((await selected.json()).propertyUrl, "https://example.com/");

    const report = await route("/gsc/report", "POST", { startDate: "2026-09-01", endDate: "2026-11-29" });
    const reportBody = await report.json();
    assert.equal(report.status, 200);
    assert.equal(reportBody.totals.clicks, 42);
    assert.equal(reportBody.queries[0].term, "nava seo");
    assert.equal(reportBody.pages[0].term, "https://example.com/");
    assert.equal(reportBody.devices[0].term, "DESKTOP");
    assert.ok(reportBody.syncedAt);

    const disconnected = await route("/gsc/connection", "DELETE");
    assert.equal(disconnected.status, 200);
    assert.equal((await disconnected.json()).connected, false);
    assert.equal(connection, null);
    assert.equal(revokedToken, "mock-refresh-token");
    const finalStatus = await route("/gsc/status");
    assert.equal((await finalStatus.json()).connected, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
