import test from "node:test";
import assert from "node:assert/strict";
import { GRAPHIC_CANVAS, composeScene, createPalette, graphicDocument } from "../video-engine/navi-studio/graphics.js";

test("graphic canvas is fixed portrait 1080x1920", () => {
  assert.deepEqual(GRAPHIC_CANVAS, { width: 1080, height: 1920 });
});
test("palette rejects unsafe colors and preserves valid colors", () => {
  const palette = createPalette({ primary: "url(javascript:alert(1))", text: "#112233" });
  assert.equal(palette.primary, "#7657E8");
  assert.equal(palette.text, "#112233");
});
test("document is HTML and CSS only, never SVG", () => {
  const html = graphicDocument({ title: '<script>alert("x")</script>', width: 99999, height: 20 });
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /width|nava-frame/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<svg|<path|<circle|<rect/i);
});
test("Persian content is escaped and document direction is RTL", () => {
  const html = composeScene({ title: "آموزش", subtitle: '<img src=x onerror="alert(1)">' }).markup;
  assert.match(html, /<html lang="fa" dir="rtl">/);
  assert.match(html, /آموزش/);
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(html, /<img/);
});
test("scene composition is deterministic and returns portrait HTML/CSS", () => {
  const a = composeScene({ title: "آموزش", subtitle: "نمونه" });
  const b = composeScene({ title: "آموزش", subtitle: "نمونه" });
  assert.equal(a.markup, b.markup);
  assert.equal(a.format, "html-css");
  assert.match(a.markup, /\.nava-content/);
  assert.match(a.markup, /@keyframes float-one/);
  assert.equal(a.width, 1080);
  assert.equal(a.height, 1920);
});
