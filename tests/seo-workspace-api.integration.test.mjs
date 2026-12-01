import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../modules/managed-sites.js", import.meta.url), "utf8")
  .replace(/^import \{ json \} from "\.\/shared\.js";\s*$/m, "")
  .replace(/^import \{ ALLOWED_ORIGIN \} from "\.\/config\.js";\s*$/m, "")
  .replace(/^import \{ authorizeNaviRequest \} from "\.\/navi-auth\.js";\s*$/m, "")
  .replace(/^import \{ discoverSite \} from "\.\/seo\.js";\s*$/m, "");

let authResult = { valid: true, user: { id: "owner-a" } };
const prefix = `
const ALLOWED_ORIGIN = "https://honrrpower-a11y.github.io";
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json" }
});
const authorizeNaviRequest = async () => authResult;
const discoverSite = async () => ({ discovery: { pages: [] } });
export function __setAuth(value) { authResult = value; }
`;
const { handleManagedSitesRoute, __setAuth } = await import(
  "data:text/javascript;base64," + Buffer.from(prefix + source).toString("base64")
);

function createDb() {
  const rows = new Map();
  return {
    rows,
    prepare(sql) {
      let values = [];
      return {
        bind(...args) { values = args; return this; },
        async run() {
          if (sql.includes("INSERT INTO navi_seo_workspaces_v1")) {
            const [owner, host, siteUrl, workspaceJson, createdAt, updatedAt] = values;
            const key = owner + "|" + host;
            const previous = rows.get(key);
            rows.set(key, {
              owner_id: owner, site_host: host, site_url: siteUrl,
              workspace_json: workspaceJson,
              created_at: previous?.created_at || createdAt,
              updated_at: updatedAt
            });
          }
          return { meta: { changes: 1 } };
        },
        async first() {
          if (sql.includes("FROM navi_seo_workspaces_v1") && sql.includes("site_host = ?")) {
            const [owner, host] = values;
            return rows.get(owner + "|" + host) || null;
          }
          if (sql.includes("FROM navi_seo_workspaces_v1") && sql.includes("ORDER BY updated_at DESC")) {
            const [owner] = values;
            return [...rows.values()]
              .filter(row => row.owner_id === owner)
              .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0] || null;
          }
          return null;
        },
        async all() { return { results: [] }; }
      };
    }
  };
}

function request(method, path = "/managed-sites/seo-workspace", body) {
  return new Request("https://api.example.test" + path, {
    method,
    headers: {
      Origin: "https://honrrpower-a11y.github.io",
      ...(body ? { "content-type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
}

async function call(db, req) {
  const response = await handleManagedSitesRoute({
    request: req,
    origin: "https://honrrpower-a11y.github.io",
    corsOrigin: "https://honrrpower-a11y.github.io",
    env: { NAVA_DB: db }
  });
  return { status: response.status, body: await response.json() };
}

test("SEO workspace PUT persists and GET without site restores the latest workspace", async () => {
  const db = createDb();
  __setAuth({ valid: true, user: { id: "owner-a" } });
  const workspace = { strategy: { title: "Growth plan" }, actions: [{ id: "a1" }] };
  const saved = await call(db, request("PUT", undefined, {
    site: "https://example.com/seo",
    workspace
  }));
  assert.equal(saved.status, 200);
  assert.equal(saved.body.success, true);

  const restored = await call(db, request("GET"));
  assert.equal(restored.status, 200);
  assert.deepEqual(restored.body.workspace, workspace);
  assert.equal(restored.body.siteUrl, "https://example.com");
  assert.ok(restored.body.updatedAt);
});

test("SEO workspace GET with a site only returns that owner's matching host", async () => {
  const db = createDb();
  __setAuth({ valid: true, user: { id: "owner-a" } });
  await call(db, request("PUT", undefined, { site: "https://one.example", workspace: { id: 1 } }));
  await call(db, request("PUT", undefined, { site: "https://two.example", workspace: { id: 2 } }));

  const result = await call(db, request("GET", "/managed-sites/seo-workspace?site=https%3A%2F%2Fone.example"));
  assert.deepEqual(result.body.workspace, { id: 1 });
  assert.equal(result.body.siteUrl, "https://one.example");
});

test("SEO workspace records are isolated between authenticated owners", async () => {
  const db = createDb();
  __setAuth({ valid: true, user: { id: "owner-a" } });
  await call(db, request("PUT", undefined, { site: "https://example.com", workspace: { private: "A" } }));

  __setAuth({ valid: true, user: { id: "owner-b" } });
  const result = await call(db, request("GET"));
  assert.equal(result.status, 200);
  assert.equal(result.body.workspace, null);
  assert.equal(result.body.siteUrl, null);
});

test("SEO workspace endpoints reject unauthenticated requests", async () => {
  const db = createDb();
  __setAuth({ valid: false, error: "ابتدا وارد حساب NAVI شو.", status: 401 });
  const result = await call(db, request("GET"));
  assert.equal(result.status, 401);
  assert.equal(result.body.success, false);
});

test("SEO workspace PUT requires a site URL", async () => {
  const db = createDb();
  __setAuth({ valid: true, user: { id: "owner-a" } });
  const result = await call(db, request("PUT", undefined, { workspace: { id: 1 } }));
  assert.equal(result.status, 400);
  assert.equal(result.body.code, "SEO_WORKSPACE_SITE_REQUIRED");
});
