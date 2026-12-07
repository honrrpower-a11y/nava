import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("every newly supported NAVI semantic symbol has a deterministic renderer branch", async () => {
  const source = await readFile(new URL("../video-studio.js", import.meta.url), "utf8");
  const symbols = [
    "plant", "flower", "sun", "cloud", "moon", "water", "mountain",
    "trophy", "clock", "calendar", "phone", "laptop", "lock", "shield",
    "people", "handshake", "megaphone"
  ];
  for (const symbol of symbols) {
    assert.match(
      source,
      new RegExp('element\\.symbol\\s*===\\s*["\\']' + symbol + '["\\']'),
      "Missing renderer for semantic symbol: " + symbol
    );
  }
});

test("NAVI graphic renderer keeps drawing through Canvas primitives, without SVG injection", async () => {
  const source = await readFile(new URL("../video-studio.js", import.meta.url), "utf8");
  const start = source.indexOf("function drawNaviGraphicFallback");
  const end = source.indexOf("\n  function ", start + 10);
  assert.notEqual(start, -1, "NAVI graphic renderer exists");
  const renderer = source.slice(start, end === -1 ? source.length : end);
  assert.match(renderer, /ctx\\.beginPath/);
  assert.match(renderer, /ctx\\.stroke/);
  assert.doesNotMatch(renderer, /<svg/i);
});
