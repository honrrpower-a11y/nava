import test from "node:test";
import assert from "node:assert/strict";

import { classifyNaviGeminiError, requestGemini } from "../modules/navi.js";

test("Ollama Cloud is disabled and never called even when its API key is configured", async () => {
  let called = false;
  await assert.rejects(() => requestGemini({
    ollamaApiKey: "ollama-test-key",
    ollamaModel: "deepseek-v4.1-flash",
    systemInstruction: "Answer in Persian.",
    contents: [{ role: "user", parts: [{ text: "سلام" }] }],
    fetchImpl: async () => {
      called = true;
      throw new Error("Ollama Cloud must remain disabled");
    }
  }), /No compatible AI provider API key is configured/);
  assert.equal(called, false);
});

test("Ollama billing and provider errors remain safely classifiable for legacy diagnostics", () => {
  assert.equal(classifyNaviGeminiError({ provider: "ollama", httpStatus: 401 }).code, "OLLAMA_AUTH_CONFIG");
  assert.equal(classifyNaviGeminiError({ provider: "ollama", httpStatus: 429 }).code, "OLLAMA_RATE_LIMIT");
  assert.equal(classifyNaviGeminiError({ provider: "ollama", httpStatus: 503 }).code, "OLLAMA_PROVIDER_ERROR");
});
