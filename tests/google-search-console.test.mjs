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
