import test from "node:test";
import assert from "node:assert/strict";

import { classifyNaviGeminiError, requestGemini } from "../modules/navi.js";

test("Ollama Cloud is used as a text-only provider when primary keys are absent", async () => {
  const calls = [];
  const result = await requestGemini({
    ollamaApiKey: "ollama-test-key",
    ollamaModel: "deepseek-v4.1-flash",
    systemInstruction: "Answer in Persian.",
    contents: [{ role: "user", parts: [{ text: "سلام" }] }],
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({
        choices: [{ message: { role: "assistant", content: "سلام، پاسخ آزمایشی." }, finish_reason: "stop" }]
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
  });

  assert.equal(result.reply, "سلام، پاسخ آزمایشی.");
  assert.deepEqual(result.provider, { name: "ollama", model: "deepseek-v4.1-flash" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://ollama.com/v1/chat/completions");
  assert.equal(calls[0].init.headers.Authorization, "Bearer ollama-test-key");
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.model, "deepseek-v4.1-flash");
  assert.equal(body.messages.at(-1).content[0].text, "سلام");
});

test("Ollama is not used as a fallback for image requests", async () => {
  let called = false;
  await assert.rejects(() => requestGemini({
    ollamaApiKey: "ollama-test-key",
    systemInstruction: "Analyze this image.",
    contents: [{ role: "user", parts: [
      { text: "What is in this image?" },
      { inlineData: { mimeType: "image/png", data: "aGVsbG8=" } }
    ] }],
    fetchImpl: async () => {
      called = true;
      throw new Error("Ollama must not receive image requests in this integration");
    }
  }), /No compatible AI provider API key is configured/);
  assert.equal(called, false);
});

test("Ollama errors are classified without exposing provider response details", () => {
  assert.equal(classifyNaviGeminiError({ provider: "ollama", httpStatus: 401 }).code, "OLLAMA_AUTH_CONFIG");
  assert.equal(classifyNaviGeminiError({ provider: "ollama", httpStatus: 429 }).code, "OLLAMA_RATE_LIMIT");
  assert.equal(classifyNaviGeminiError({ provider: "ollama", httpStatus: 503 }).code, "OLLAMA_PROVIDER_ERROR");
});
