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
