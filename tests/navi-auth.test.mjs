import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {
  createNaviSession,
  hashNaviPassword,
  verifyNaviPassword,
  verifyNaviSession
} from "../modules/navi-auth.js";

test("PBKDF2 password hashes verify only the correct password", async () => {
  const hash = await hashNaviPassword("a-strong-test-password");
  assert.match(hash, /^pbkdf2\$310000\$/);
  assert.equal(await verifyNaviPassword("a-strong-test-password", hash), true);
  assert.equal(await verifyNaviPassword("wrong-password", hash), false);
});

test("password hashing rejects short passwords", async () => {
  await assert.rejects(() => hashNaviPassword("short"));
});

test("signed sessions retain the server-selected user identity and role", async () => {
  const secret = "test-session-secret-with-enough-entropy";
  const token = await createNaviSession(secret, {
    id: "user-123",
    username: "sample",
    display_name: "Sample User",
    role: "user"
  });
  const session = await verifyNaviSession(token, secret);
  assert.equal(session.sub, "user-123");
  assert.equal(session.name, "Sample User");
  assert.equal(session.role, "user");
});

test("expired owner sessions can only be verified inside the bounded refresh grace period", async () => {
  const { base64UrlEncode, getNaviSigningKey } = await import("../modules/navi-auth.js");
  const secret = "test-session-secret-with-enough-entropy";
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: "nava-navi", sub: "owner", name: "مالک", role: "owner",
    iat: now - 13 * 60 * 60, exp: now - 60 * 60
  };
  const payloadPart = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await getNaviSigningKey(secret);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payloadPart));
  const token = payloadPart + "." + base64UrlEncode(new Uint8Array(signature));
  assert.equal(await verifyNaviSession(token, secret), null);
  assert.equal((await verifyNaviSession(token, secret, { allowExpiredWithinSeconds: 48 * 60 * 60 }))?.sub, "owner");
  assert.equal(await verifyNaviSession(token, secret, { allowExpiredWithinSeconds: 30 * 60 }), null);
});

test("NAVI refresh endpoint renews an expired signed user session only while its D1 account remains active", async () => {
  const { handleNaviRoute } = await import("../modules/navi.js");
  const secret = "test-session-secret-with-enough-entropy";
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: "nava-navi", sub: "user-123", name: "کاربر", role: "user",
    iat: now - 13 * 60 * 60, exp: now - 60 * 60
  };
  const payloadPart = (await import("../modules/navi-auth.js")).base64UrlEncode(
    new TextEncoder().encode(JSON.stringify(payload))
  );
  const { getNaviSigningKey, base64UrlEncode } = await import("../modules/navi-auth.js");
  const key = await getNaviSigningKey(secret);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payloadPart));
  const expiredToken = payloadPart + "." + base64UrlEncode(new Uint8Array(signature));
  const request = new Request("https://worker.example/navi-session-refresh", {
    method: "POST",
    headers: {
      Origin: "https://honrrpower-a11y.github.io",
      Authorization: "Bearer " + expiredToken
    }
  });
  const response = await handleNaviRoute({
    request,
    env: {
      NAVI_SESSION_SECRET: secret,
      NAVA_DB: {
        prepare(sql) {
          assert.match(sql, /FROM users WHERE id = \?/);
          return { bind(id) {
            assert.equal(id, "user-123");
            return { async first() {
              return { id: "user-123", username: "sample-user", display_name: "کاربر", role: "user", status: "active" };
            } };
          } };
        }
      }
    },
    url: new URL(request.url),
    origin: "https://honrrpower-a11y.github.io",
    corsOrigin: "https://honrrpower-a11y.github.io"
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.expiresIn, 43200);
  assert.equal((await verifyNaviSession(body.token, secret))?.sub, "user-123");
});

test("session verification rejects a modified token", async () => {
  const token = await createNaviSession("test-session-secret");
  const changed = token.slice(0, -1) + (token.endsWith("a") ? "b" : "a");
  assert.equal(await verifyNaviSession(changed, "test-session-secret"), null);
});


test("active user sessions resolve the current account role and display name from D1", async () => {
  const { authorizeNaviRequest } = await import("../modules/navi-auth.js");
  const secret = "test-session-secret-with-enough-entropy";
  const token = await createNaviSession(secret, {
    id: "user-123", display_name: "Old Name", role: "user"
  });
  const env = {
    NAVI_SESSION_SECRET: secret,
    NAVA_DB: {
      prepare(sql) {
        assert.match(sql, /FROM users WHERE id = \?/);
        return {
          bind(id) {
            assert.equal(id, "user-123");
            return { async first() { return { id, display_name: "Current Name", role: "user", status: "active" }; } };
          }
        };
      }
    }
  };
  const result = await authorizeNaviRequest(new Request("https://example.test", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(result.valid, true);
  assert.equal(result.user.display_name, "Current Name");
});

test("disabled user sessions are rejected immediately", async () => {
  const { authorizeNaviRequest } = await import("../modules/navi-auth.js");
  const secret = "test-session-secret-with-enough-entropy";
  const token = await createNaviSession(secret, { id: "user-disabled", role: "user" });
  const env = {
    NAVI_SESSION_SECRET: secret,
    NAVA_DB: {
      prepare() {
        return { bind() { return { async first() { return { id: "user-disabled", role: "user", status: "disabled" }; } }; } };
      }
    }
  };
  const result = await authorizeNaviRequest(new Request("https://example.test", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(result.valid, false);
  assert.equal(result.code, "NAVI_ACCOUNT_DISABLED");
});


test("owner sessions are checked against the active owner row in D1", async () => {
  const { authorizeNaviRequest } = await import("../modules/navi-auth.js");
  const secret = "test-session-secret-with-enough-entropy";
  const token = await createNaviSession(secret, {
    id: "owner", display_name: "Owner", role: "owner"
  });
  const env = {
    NAVI_SESSION_SECRET: secret,
    NAVA_DB: {
      prepare() {
        return {
          bind() {
            return { async first() {
              return { id: "owner", display_name: "مالک", role: "owner", status: "active" };
            } };
          }
        };
      }
    }
  };
  const result = await authorizeNaviRequest(new Request("https://example.test", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(result.valid, true);
  assert.equal(result.user.role, "owner");
});

test("disabled owner sessions are rejected immediately", async () => {
  const { authorizeNaviRequest } = await import("../modules/navi-auth.js");
  const secret = "test-session-secret-with-enough-entropy";
  const token = await createNaviSession(secret, { id: "owner", role: "owner" });
  const env = {
    NAVI_SESSION_SECRET: secret,
    NAVA_DB: {
      prepare() {
        return { bind() { return { async first() {
          return { id: "owner", role: "owner", status: "disabled" };
        } }; } };
      }
    }
  };
  const result = await authorizeNaviRequest(new Request("https://example.test", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(result.valid, false);
  assert.equal(result.code, "NAVI_ACCOUNT_DISABLED");
});

test("owner login enrolls a browser-derived verifier without server-side PBKDF2", async () => {
  const { handleNaviRoute } = await import("../modules/navi.js");
  const oldSecret = "legacy-owner-password-123";
  const verifier = await hashNaviPassword("legacy-owner-password-123");
  const ownerRow = {
    id: "owner", username: "owner", display_name: "مالک",
    role: "owner", status: "active", password_hash: null
  };
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              assert.ok(sql.includes("FROM users WHERE id = ?"));
              return { ...ownerRow };
            },
            async run() {
              assert.match(sql, /UPDATE users SET .*password_hash/s);
              ownerRow.password_hash = values[0];
              return { success: true, meta: { changes: 1 } };
            }
          };
        }
      };
    }
  };
  const env = {
    NAVI_SESSION_SECRET: "test-session-secret-with-enough-entropy",
    NAVI_OWNER_PASSWORD: oldSecret,
    NAVA_DB: db
  };
  const request = new Request("https://worker.example/navi-login", {
    method: "POST",
    headers: {
      Origin: "https://honrrpower-a11y.github.io",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ username: "owner", password: oldSecret, passwordHash: verifier })
  });
  const response = await handleNaviRoute({
    request,
    env,
    url: new URL(request.url),
    origin: "https://honrrpower-a11y.github.io",
    corsOrigin: "https://honrrpower-a11y.github.io"
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).success, true);
  assert.equal(ownerRow.password_hash, verifier);
});


test("owner sessions are rejected if the D1 row no longer grants owner role", async () => {
  const { authorizeNaviRequest } = await import("../modules/navi-auth.js");
  const secret = "test-session-secret-with-enough-entropy";
  const token = await createNaviSession(secret, { id: "owner", role: "owner" });
  const env = {
    NAVI_SESSION_SECRET: secret,
    NAVA_DB: {
      prepare() {
        return { bind() { return { async first() {
          return { id: "owner", role: "user", status: "active" };
        } }; } };
      }
    }
  };
  const result = await authorizeNaviRequest(new Request("https://example.test", {
    headers: { Authorization: "Bearer " + token }
  }), env);
  assert.equal(result.valid, false);
  assert.equal(result.code, "NAVI_OWNER_REQUIRED");
});

test("production deploy workflow guards the approved Worker and D1 target", () => {
  const workflow = readFileSync(
    new URL("../.github/workflows/navi-production-deploy.yml", import.meta.url),
    "utf8"
  );
  assert.match(workflow, /branches:\s*\n\s*- main/);
  assert.match(workflow, /modules\/navi-auth\.js/);
  assert.match(workflow, /database_name:\s*'nava-memory'/);
  assert.match(workflow, /database_id:\s*'56f30fed-a03b-4e36-a320-cbef3dfeaf12'/);
  assert.match(workflow, /actual\[key\] !== expected\[key\]/);
  assert.match(workflow, /No database migrations will run/);
});


test("temporary guest QA mode is limited to creative routes and does not unlock account data", async () => {
  const { authorizeNaviRequest } = await import("../modules/navi-auth.js");
  const env = { NAVA_GUEST_TEST_MODE: "true" };
  for (const path of ["/navi-chat", "/image/generate", "/logo/generate", "/video-music/generate", "/video-assets/search-images"]) {
    const result = await authorizeNaviRequest(new Request("https://worker.example" + path), env);
    assert.equal(result.valid, true, path);
    assert.equal(result.guest, true, path);
    assert.equal(result.user.role, "guest", path);
    assert.equal(result.user.id, "guest-test", path);
  }
  for (const path of ["/navi-history", "/navi-projects", "/navi-memory", "/business/profiles", "/seo/audit"]) {
    const result = await authorizeNaviRequest(new Request("https://worker.example" + path), env);
    assert.equal(result.valid, false, path);
    assert.equal(result.code, "NAVI_AUTH_REQUIRED", path);
  }
});

test("guest QA mode never overrides a supplied but invalid bearer token", async () => {
  const { authorizeNaviRequest } = await import("../modules/navi-auth.js");
  const result = await authorizeNaviRequest(new Request("https://worker.example/navi-chat", {
    headers: { Authorization: "Bearer invalid-token" }
  }), { NAVA_GUEST_TEST_MODE: "true", NAVI_SESSION_SECRET: "test-session-secret" });
  assert.equal(result.valid, false);
});
