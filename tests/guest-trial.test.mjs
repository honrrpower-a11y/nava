import test from "node:test";
import assert from "node:assert/strict";
import { createGuestVisitorHash, createGuestIpHash, handleGuestTrial } from "../modules/guest-trial.js";

test("guest visitor identity remains deterministic and secret-bound", async () => {
  const id = "2f8b7c1a-7e3d-4b9c-9a10-8f7c6d5e4a32";
  const first = await createGuestVisitorHash(id, "test-secret-key");
  assert.equal(first, await createGuestVisitorHash(id, "test-secret-key"));
  assert.notEqual(first, await createGuestVisitorHash("3f8b7c1a-7e3d-4b9c-9a10-8f7c6d5e4a32", "test-secret-key"));
  assert.notEqual(first, await createGuestVisitorHash(id, "another-secret-key"));
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.equal(first.includes("2f8b7c1a"), false);
});

test("IP identity uses a separate HMAC namespace", async () => {
  const visitor = await createGuestVisitorHash("2f8b7c1a-7e3d-4b9c-9a10-8f7c6d5e4a32", "test-secret-key");
  const ip = await createGuestIpHash("203.0.113.10", "test-secret-key");
  assert.notEqual(visitor, ip);
  assert.notEqual(ip, await createGuestIpHash("203.0.113.11", "test-secret-key"));
});

test("guest logo access is unlimited and does not require DB, visitor ID, or IP quota", async () => {
  for (let i = 0; i < 25; i += 1) {
    const request = new Request("https://worker.example/navi-guest-trial", {
      method: "POST",
      headers: { Origin: "https://honrrpower-a11y.github.io", "Content-Type": "application/json" },
      body: JSON.stringify({ studio: "logo" })
    });
    const response = await handleGuestTrial({
      request, env: {}, origin: "https://honrrpower-a11y.github.io",
      corsOrigin: "https://honrrpower-a11y.github.io"
    });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.success, true);
    assert.equal(data.authenticated, false);
    assert.equal(data.unlimited, true);
    assert.equal(data.remaining, null);
  }
});

test("guest trial rejects invalid origins and unsupported studio names", async () => {
  const badOrigin = new Request("https://worker.example/navi-guest-trial", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ studio: "logo" })
  });
  assert.equal((await handleGuestTrial({ request: badOrigin, env: {}, origin: "https://evil.example", corsOrigin: "null" })).status, 403);

  const badStudio = new Request("https://worker.example/navi-guest-trial", {
    method: "POST", headers: { Origin: "https://honrrpower-a11y.github.io", "Content-Type": "application/json" },
    body: JSON.stringify({ studio: "private-account" })
  });
  assert.equal((await handleGuestTrial({ request: badStudio, env: {}, origin: "https://honrrpower-a11y.github.io", corsOrigin: "https://honrrpower-a11y.github.io" })).status, 400);
});


test("guest QA mode bypasses logo trial counters without touching D1", async () => {
  const { handleGuestTrial } = await import("../modules/guest-trial.js");
  const response = await handleGuestTrial({
    request: new Request("https://worker.example/navi-guest-trial", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId: "guest-test-visitor" })
    }),
    env: { NAVA_GUEST_TEST_MODE: "true" },
    origin: "https://honrrpower-a11y.github.io",
    corsOrigin: "https://honrrpower-a11y.github.io"
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.authenticated, true);
  assert.equal(body.guestTestMode, true);
  assert.equal(body.remaining, null);
});
