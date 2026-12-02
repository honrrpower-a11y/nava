import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const moduleSource = readFileSync(new URL("../modules/managed-sites.js", import.meta.url), "utf8");
const seoSource = readFileSync(new URL("../modules/seo.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../index.js", import.meta.url), "utf8");
const migration = readFileSync(new URL("../migrations/navi-production-reconcile/0014_navi_managed_sites.sql", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const ui = readFileSync(new URL("../seo-managed-sites.js", import.meta.url), "utf8");
const seoStudio = readFileSync(new URL("../seo-studio.js", import.meta.url), "utf8");

test("managed sites require authenticated owner-scoped HTTPS registration and ownership proof", () => {
  assert.match(moduleSource, /authorizeNaviRequest/);
  assert.match(moduleSource, /url\.protocol !== "https:"/);
  assert.match(moduleSource, /verification_token_hash/);
  assert.match(moduleSource, /https-well-known-file/);
  assert.match(moduleSource, /\.well-known\/nava-site-verification/);
  assert.match(moduleSource, /redirect: "manual"/);
  assert.match(moduleSource, /WHERE id = \? AND owner_id = \?/);
});

test("managed site audits only run after verification and reuse the bounded SEO crawler", () => {
  assert.match(moduleSource, /site\.status !== "verified"/);
  assert.match(moduleSource, /discoverSite\(\{ url: site\.site_url/);
  assert.match(seoSource, /export async function discoverSite/);
  assert.match(moduleSource, /INSERT INTO navi_managed_site_audits/);
  assert.match(moduleSource, /audit_json/);
});

test("managed site routes are wired into the production Worker", () => {
  assert.match(worker, /handleManagedSitesRoute/);
  assert.match(worker, /from "\.\/modules\/managed-sites\.js"/);
});

test("managed site data and audit history are isolated by owner and cascade on deletion", () => {
  assert.match(migration, /owner_id TEXT NOT NULL REFERENCES users\(id\) ON DELETE CASCADE/);
  assert.match(migration, /site_id TEXT NOT NULL REFERENCES navi_managed_sites\(id\) ON DELETE CASCADE/);
  assert.match(migration, /UNIQUE\(owner_id, site_url\)/);
  assert.match(moduleSource, /WHERE site_id = \? AND owner_id = \?/);
});

test("SEO Studio exposes registration, ownership verification, and per-site read-only audit controls", () => {
  assert.match(html, /id="seoManagedSites"/);
  assert.match(html, /id="seoManagedSitesForm"/);
  assert.match(html, /id="seoManagedSiteVerificationGuide"/);
  assert.match(html, /seo-managed-sites\.js/);
  assert.match(ui, /\/managed-sites/);
  assert.match(ui, /بررسی مالکیت دامنه/);
  assert.match(ui, /بررسی کامل سایت/);
  assert.match(ui, /window\.confirm/);
});


test("SEO workspace persistence is authenticated, owner-scoped, bounded, and available across devices", () => {
  assert.match(moduleSource, /CREATE TABLE IF NOT EXISTS navi_seo_workspaces_v1/);
  assert.match(moduleSource, /PRIMARY KEY \(owner_id, site_host\)/);
  assert.match(moduleSource, /url\.pathname === "\/managed-sites\/seo-workspace"/);
  assert.match(moduleSource, /\["GET", "PUT", "DELETE"\]\.includes\(request\.method\)/);
  assert.match(moduleSource, /WHERE owner_id = \? AND site_host = \?/);
  assert.match(moduleSource, /WHERE owner_id = \? ORDER BY updated_at DESC LIMIT 1/);
  assert.match(moduleSource, /siteUrl: row\?\.site_url \|\| null/);
  assert.match(moduleSource, /ON CONFLICT\(owner_id, site_host\) DO UPDATE/);
  assert.match(moduleSource, /workspaceJson\.length > 180000/);
  assert.match(moduleSource, /authorizeNaviRequest\(request, env\)/);
  assert.match(seoStudio, /\/managed-sites\/seo-workspace/);
  assert.match(seoStudio, /loadSeoWorkspaceFromServer/);
  assert.match(seoStudio, /saveSeoWorkspaceToServer/);
  assert.match(seoStudio, /if \(!config\?\.apiBase \|\| !token\) return null/);
  assert.match(seoStudio, /!siteInput\.value\.trim\(\) && result\.siteUrl/);
  assert.match(seoStudio, /renderRestoredSeoRoadmap/);
  assert.match(seoStudio, /nava\.seo\.workspace\.v1/);
});


test("Worker CORS allows authenticated managed-site and SEO workspace mutations", () => {
  const shared = readFileSync(new URL("../modules/shared.js", import.meta.url), "utf8");
  assert.match(shared, /Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS"/);
});


test("Worker CORS allows authenticated managed-site and SEO workspace mutations", () => {
  const shared = readFileSync(new URL("../modules/shared.js", import.meta.url), "utf8");
  const worker = readFileSync(new URL("../index.js", import.meta.url), "utf8");
  assert.match(shared, /Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS"/);
  assert.match(worker, /Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS"/);
});
