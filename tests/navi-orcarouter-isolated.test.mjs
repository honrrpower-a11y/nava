import test from "node:test";
import assert from "node:assert/strict";
import { requestOrcaRouterModel } from "../modules/navi.js";

test("OrcaRouter isolated client uses official endpoint", async () => {
  let captured;
  const result = await requestOrcaRouterModel({
    apiKey: "test-secret", model: "orcarouter/free", prompt: "سلام، خودت را معرفی کن.",
    fetchImpl: async (url, init) => {
      captured = { url: String(url), init };
      return new Response(JSON.stringify({ choices: [{ message: { content: "سلام، من یک مدل آزمایشی هستم." } }] }), { status: 200 });
    }
  });
  assert.equal(result.reply, "سلام، من یک مدل آزمایشی هستم.");
  assert.equal(result.model, "orcarouter/free");
  assert.equal(captured.url, "https://api.orcarouter.ai/v1/chat/completions");
  assert.equal(captured.init.headers.Authorization, "Bearer test-secret");
  assert.equal(JSON.parse(captured.init.body).model, "orcarouter/free");
});

test("OrcaRouter canvas mode requests raw Canvas JavaScript and strips fences", async () => {
  let body;
  const result = await requestOrcaRouterModel({
    apiKey: "test-secret", model: "orcarouter/free", mode: "canvas", prompt: "یک گربه بکش.",
    fetchImpl: async (_url, init) => {
      body = JSON.parse(init.body);
      return new Response(JSON.stringify({ choices: [{ message: { content: "```js\nctx.fillRect(0, 0, W, H);\n```" } }] }), { status: 200 });
    }
  });
  assert.equal(body.temperature, 0.35);
  assert.match(body.messages[0].content, /Canvas 2D illustrator/);
  assert.equal(result.reply, "ctx.fillRect(0, 0, W, H);");
});

test("OrcaRouter preserves safe upstream diagnostics", async () => {
  await assert.rejects(() => requestOrcaRouterModel({
    apiKey: "test-secret", prompt: "سلام",
    fetchImpl: async () => new Response(JSON.stringify({ error: { code: "rate_limit", message: "too many requests" } }), { status: 429 })
  }), error => {
    assert.equal(error.httpStatus, 429);
    assert.equal(error.providerCode, "rate_limit");
    assert.equal(error.providerMessage, "too many requests");
    assert.doesNotMatch(JSON.stringify(error), /test-secret/);
    return true;
  });
});

test("OrcaRouter detects empty content without exposing credentials", async () => {
  await assert.rejects(() => requestOrcaRouterModel({
    apiKey: "test-secret", prompt: "سلام",
    fetchImpl: async () => new Response(JSON.stringify({ choices: [{ finish_reason: "length", message: { content: "" } }] }), { status: 200 })
  }), error => {
    assert.equal(error.httpStatus, 502);
    assert.equal(error.finishReason, "length");
    assert.match(error.responseShape, /contentLength=0/);
    assert.doesNotMatch(JSON.stringify(error), /test-secret/);
    return true;
  });
});
