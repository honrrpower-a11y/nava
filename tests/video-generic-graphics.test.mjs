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
  assert.match(video, /function hasSemanticHeroGraphic/);
  assert.match(video, /scene\.graphicElements = elements\.slice\(0, 16\)/);
  assert.doesNotMatch(video, /const safeShapes = \[/);
  assert.match(video, /یک تصویر اصلیِ مشخص و قابل‌شناسایی/);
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
  assert.match(html, /video-studio\.js\?v=navi-video-hero-contract-20261212-2/);
});


test("missing no-photo graphicReason is repaired without hard-coded semantic topic inference", () => {
  const repairAt = video.indexOf('if (!String(scene.graphicReason || "").trim())');
  const elementsAt = video.indexOf("scene.graphicElements = elements.slice(0, 16);");
  assert.ok(elementsAt >= 0 && repairAt > elementsAt);
  assert.ok(video.includes('scene.graphicReason = "برای نمایش "'));
  assert.ok(video.includes("تصویرسازی اختصاصی با مسیرها و شکل‌های برداری"));
  assert.match(video, /The creative model owns scene-specific visual meaning/);
  assert.match(video, /Do not infer a subject[\s\S]*?from keyword lists/);
  assert.match(video, /Keep only supported local PNG symbols/);
  assert.match(video, /authored Canvas paths\/primitives carry the concept instead/);
  assert.doesNotMatch(video, /const semanticSymbols\\s*=/);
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

test("semantic person and closed-path heroes receive renderer-safe minimum dimensions", () => {\n  assert.match(video, /const semanticHero = element\\.type === "person" \\|\\| \\(element\\.type === "path" && element\\.closed === true/);\n  assert.match(video, /minHeroWidth = semanticHero \\? 18 : \\.5, minHeroHeight = semanticHero \\? 24 : \\.5/);\n  assert.match(video, /width:number\\(element\\.width,semanticHero\\?28:12,minHeroWidth,100\\)/);\n  assert.match(video, /height:number\\(element\\.height,semanticHero\\?36:8,minHeroHeight,100\\)/);\n});\n\ntest("semantic PNG illustrations are promoted to a large no-photo scene focal point", () => {
  const start = video.indexOf("function drawNaviGraphicFallback");
  const end = video.indexOf("function drawFrame", start);
  assert.ok(start >= 0 && end > start, "Could not locate the no-photo graphic renderer.");
  const renderer = video.slice(start, end);
  assert.match(renderer, /const heroIconIndex=elements\.findIndex/);
  assert.match(renderer, /naviIllustrationCache\.get\(id\)/);
  assert.match(renderer, /size=Math\.min\(w\*layout\.scale,h\*\.37\)/);
  assert.match(renderer, /const composition= Math\.abs\(seedHash>>>0\)%4/);
  assert.match(renderer, /shape:"bracket"/);
  assert.match(renderer, /shape:"pedestal"/);
  assert.match(renderer, /ctx\.drawImage\(image,cx-dw\/2,cy-dh\/2\+floatY,dw,dh\)/);
  assert.match(renderer, /if\(index===heroIconIndex\)return/);
  assert.match(video, /drawNaviGraphicFallback\(activeStoryIndex,activeStory,storyLocal\)/);
});


test("human motion scenes render an articulated semantic person instead of a circle-and-line placeholder", () => {
  assert.match(video, /"person"\]\);/);
  const start = video.indexOf('case "person":');
  const end = video.indexOf('case "icon":', start);
  assert.ok(start >= 0 && end > start, "Missing articulated person Canvas renderer.");
  const renderer = video.slice(start, end);
  assert.match(renderer, /pose==="seated"\|\|pose==="sitting"/);
  assert.match(renderer, /pose==="side-stretch"\|\|pose==="stretch"\|\|pose==="overhead-stretch"/);
  assert.match(renderer, /head\(/);
  assert.match(renderer, /strokePath\(/);
  assert.match(video, /type برابر person و pose متناسب/);
});


test("NAVI video planning always exits review when a response is lost or empty", () => {
  assert.match(video, /function armNaviPlanResponseWatchdog\(/);
  assert.match(video, /118000\);/);
  assert.match(video, /clearNaviPlanResponseWatchdog\(\)/);
  assert.match(video, /پاسخ NAVI به درخواست طراحی ویدئو دریافت نشد/);
  assert.match(video, /if\(submitted\)armNaviPlanResponseWatchdog\(\)/);
  const start = video.indexOf('window.addEventListener("nava:navi-reply"');
  const end = video.indexOf('manualMotionInput?.addEventListener', start);
  const handler = video.slice(start, end);
  assert.ok(handler.includes('const rawReply=event.detail.reply'));
  assert.ok(!handler.includes("if(!reply)return;"), "Empty replies must not cancel the watchdog and leave smartAutoBuild active.");
  assert.ok(handler.includes("if(!applied&&naviPlanRetryCount<2"), "Empty replies must enter bounded automatic repair.");
});


test("semantic hero validation matches renderer person poses and accepts object-form path points", () => {
  assert.match(video, /const normalizedPose=\(\{sitting:"seated",stretch:"side-stretch","overhead-stretch":"side-stretch"\}/);
  assert.match(video, /const pointPair = point => Array\.isArray\(point\).*point\.x,point\.y/s);
  assert.match(video, /clean\.points = Array\.isArray\(element\.points\) \? element\.points\.map\(pointPair\)/);
  assert.doesNotMatch(video, /\bsceneContext\b/);
});
