import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const video = readFileSync(new URL("../video-studio.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("procedural video graphics expose reusable path, ring, and chevron primitives", () => {
  for (const primitive of ["path", "ring", "chevron"]) {
    assert.ok(video.includes(`case "${primitive}"`), `Missing Canvas renderer for ${primitive}`);
    assert.ok(video.includes(`"${primitive}"`), `Missing normalized/validated primitive ${primitive}`);
  }
  assert.match(video, /points\.length<2\|\|element\.points\.length>24/);
  assert.match(video, /Number\(value\)>=-1&&Number\(value\)<=1/);
  assert.match(video, /progressSegments=motion==="draw"\?segmentCount\*reveal:segmentCount/);
  assert.match(video, /graphicElements.length<4\|\|graphicElements.length>16/);
  assert.match(video, /لازم نیست حتماً از icon آماده استفاده کنی/);
  assert.doesNotMatch(video, /graphicElements\.icon\.missing/);
});

test("generic path graphics remain local and deterministic without image-generation or network services", () => {
  const start = video.indexOf('case "path":');
  const end = video.indexOf('case "polygon":', start);
  assert.ok(start >= 0 && end > start, "Could not locate the procedural path renderer.");
  const renderer = video.slice(start, end);
  assert.match(renderer, /ctx\.lineTo/);
  assert.match(renderer, /element\.closed===true/);
  assert.doesNotMatch(renderer, /fetch\(|XMLHttpRequest|Image\(/);
  assert.match(html, /video-studio\.js\?v=navi-procedural-primitives-20261209-1/);
});


test("missing no-photo graphicReason is repaired per scene instead of rejecting the whole plan", () => {
  const guard = 'if(!scenes.length&&plan.scenes.some(scene=>!String(scene?.graphicReason||"").trim()))';
  assert.doesNotMatch(video, new RegExp(guard.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  const repairAt = video.indexOf("if (!String(scene.graphicReason || \"\").trim())");
  const elementsAt = video.indexOf("scene.graphicElements = elements.slice(0, 16);");
  assert.ok(elementsAt >= 0 && repairAt > elementsAt, "graphicReason must be derived after scene-specific graphic repair");
  assert.match(video, /scene\.graphicReason = "برای نمایش "/);
  assert.match(video, /sceneContext \|\| normalizeSemanticText\(creativeBrief\.contentOutline\?\.\[sceneIndex\]/);
  assert.match(video, /semanticSymbols\[0\] \|\| "بدون نماد تصویریِ نامرتبط"/);
});


test("NAVI graphic type and icon contracts stay aligned through normalization and retry validation", () => {
  assert.match(video, /const supportedGraphicTypes = new Set\(/);
  assert.match(video, /const supportedIconSymbols = new Set\(\[[\s\S]*?Object\.keys\(naviIllustrationIds\)\]/);
  assert.match(video, /if\(!element\|\|!supportedGraphicTypes\.has\(element\.type\)\)issues\.push\(prefix\+"\.type"\)/);
  assert.match(video, /element\?\.type==="icon"&&!supportedIconSymbols\.has\(element\.symbol\)/);
  assert.match(video, /const typeAliases=\{[\s\S]*?roundedrectangle:"rect"[\s\S]*?\}; const requestedType=/);
  assert.match(video, /اگر خطا شامل «هم‌خوانی کافی ندارد» است/);
  assert.match(video, /تمام اجزای کلیدی آن باید در لایه متنی صحنه مرتبط منعکس شود/);
});
