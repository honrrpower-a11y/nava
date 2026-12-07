import test from "node:test";
import assert from "node:assert/strict";
import { GRAPHIC_CANVAS, circle, composeScene, createPalette, line, roundedPanel, svgEnd, svgStart, textBlock } from "../video-engine/navi-studio/graphics.js";

test("graphic canvas is fixed portrait 1080x1920", () => {
  assert.deepEqual(GRAPHIC_CANVAS, { width: 1080, height: 1920 });
});

test("palette rejects unsafe colors and preserves known defaults", () => {
  const palette = createPalette({ primary: "url(javascript:alert(1))", text: "#112233" });
  assert.equal(palette.primary, "#7657E8");
  assert.equal(palette.text, "#112233");
});

test("SVG document escapes title and clamps dimensions", () => {
  const start = svgStart({ width: 99999, height: 20, title: '<script>alert("x")</script>' });
  assert.match(start, /width="3840" height="240"/);
  assert.match(start, /&lt;script&gt;/);
  assert.doesNotMatch(start, /<script>/);
  assert.equal(svgEnd(), "</svg>");
});

test("text is escaped and explicitly RTL by default", () => {
  const markup = textBlock({ text: '<img src=x onerror="alert(1)">' });
  assert.match(markup, /direction="rtl"/);
  assert.match(markup, /&lt;img/);
  assert.doesNotMatch(markup, /<img/);
});

test("primitive geometry clamps invalid numeric values", () => {
  assert.match(roundedPanel({ x: Infinity, width: -20, height: 100 }), /x="0"/);
  assert.match(circle({ radius: -9 }), /r="0"/);
  assert.match(line({ stroke: "red" }), /stroke="#28B8B0"/);
});

test("scene composition is deterministic and produces a complete SVG", () => {
  const first = composeScene({ title: "آموزش", subtitle: "نمونه" });
  const second = composeScene({ title: "آموزش", subtitle: "نمونه" });
  assert.equal(first.markup, second.markup);
  assert.match(first.markup, /^<svg/);
  assert.match(first.markup, /آموزش/);
  assert.match(first.markup, /<\/svg>$/);
  assert.equal(first.width, 1080);
  assert.equal(first.height, 1920);
});
