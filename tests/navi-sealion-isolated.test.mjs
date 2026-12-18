import test from "node:test";
import assert from "node:assert/strict";
import { requestSeaLionModel } from "../modules/navi.js";

test("SEA-LION isolated client uses official endpoint and model", async () => {
  let captured;
  const result = await requestSeaLionModel({
    apiKey: "test-secret", prompt: "سلام، خودت را معرفی کن.",
    fetchImpl: async (url, init) => {
      captured = { url: String(url), init };
      return new Response(JSON.stringify({ choices: [{ message: { content: "سلام، من یک مدل آزمایشی هستم." } }] }), { status: 200 });
    }
  });
  assert.equal(result.reply, "سلام، من یک مدل آزمایشی هستم.");
  assert.equal(result.model, "aisingapore/Qwen-SEA-LION-v4.5-27B-IT");
  assert.equal(captured.url, "https://api.sea-lion.ai/v1/chat/completions");
  assert.equal(captured.init.headers.Authorization, "Bearer test-secret");
  assert.equal(JSON.parse(captured.init.body).messages[1].content, "سلام، خودت را معرفی کن.");
});

test("SEA-LION canvas mode requests plain Canvas JavaScript and strips fences", async () => {
  let body;
  const result = await requestSeaLionModel({
    apiKey: "test-secret", mode: "canvas", prompt: "یک طلوع خورشید روی کوهستان بکش.",
    fetchImpl: async (_url, init) => {
      body = JSON.parse(init.body);
      return new Response(JSON.stringify({ choices: [{ message: { content: "```js\nctx.fillRect(0, 0, W, H);\n```" } }] }), { status: 200 });
    }
  });
  assert.equal(body.temperature, 0.35);
  assert.match(body.messages[0].content, /CanvasRenderingContext2D/);
  assert.equal(result.reply, "ctx.fillRect(0, 0, W, H);");
});

test("SEA-LION propagates HTTP status for controlled error handling", async () => {
  await assert.rejects(() => requestSeaLionModel({
    apiKey: "test-secret", prompt: "سلام",
    fetchImpl: async () => new Response(JSON.stringify({ error: { message: "private upstream detail" } }), { status: 429 })
  }), error => error.httpStatus === 429);
});


test("SEA-LION preserves safe provider diagnostics for an empty response", async () => {
  await assert.rejects(() => requestSeaLionModel({
    apiKey: "test-secret", mode: "canvas", prompt: "گربه",
    fetchImpl: async () => new Response(JSON.stringify({
      choices: [{ finish_reason: "length", message: { reasoning: "thinking", content: "" } }]
    }), { status: 200 })
  }), error => {
    assert.equal(error.httpStatus, 502);
    assert.equal(error.finishReason, "length");
    assert.match(error.responseShape, /messageKeys=reasoning,content/);
    return true;
  });
});

test("SEA-LION preserves provider HTTP error details without logging the key", async () => {
  await assert.rejects(() => requestSeaLionModel({
    apiKey: "test-secret", prompt: "سلام",
    fetchImpl: async () => new Response(JSON.stringify({
      error: { code: "model_not_available", message: "requested model unavailable" }
    }), { status: 404 })
  }), error => {
    assert.equal(error.httpStatus, 404);
    assert.equal(error.providerCode, "model_not_available");
    assert.equal(error.providerMessage, "requested model unavailable");
    assert.doesNotMatch(JSON.stringify(error), /test-secret/);
    return true;
  });
});
