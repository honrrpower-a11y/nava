import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const video = readFileSync(new URL("../video-studio.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const module = readFileSync(new URL("../modules/navi.js", import.meta.url), "utf8");

test("procedural video graphics expose reusable path, ring, and chevron primitives", () => {
  for (const primitive of ["path", "ring", "chevron"]) {
    assert.ok(video.includes(`case "${primitive}"`), `Missing Canvas renderer for ${primitive}`);
    assert.ok(video.includes(`"${primitive}"`), `Missing normalized/validated primitive ${primitive}`);
  }
  assert.match(video, /element\.commands\.length<=64/);
  assert.match(video, /Number\(command\[key\]\)>=-1&&Number\(command\[key\]\)<=1/);
  assert.match(video, /progressSegments=motion==="draw"\?segmentCount\*reveal:segmentCount/);
  assert.match(video, /graphicElements.length<8/);
  assert.match(video, /graphicElements.length>16/);
  assert.match(video, /مسیر اصلی فقط type=path و commands است/);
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
  assert.match(html, /video-studio\.js\?v=canvas-to-video-handoff-20261215-1/);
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

test("semantic PNG illustrations are promoted to a large no-photo scene focal point", () => {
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


test("general Persian education requests require explanatory layers, not title-only scenes", () => {
  assert.match(video, /requestsDetailedInstruction=\/\(\?:آموزش\(\?:ی\)\?\|راهنما\(\?:ی\)\?\|یادگیری/);
  assert.match(video, /هر صحنه آموزشی باید دست‌کم دو لایه متنی مستقل داشته باشد/);
  assert.match(video, /lessonLayeredScenes/);
  assert.match(video, /minimumLessonWords/);
});


test("direct wolf preview draws a recognizable hand-authored animal with Canvas and no image assets", () => {
  assert.match(video, /function drawWolfTestFrame\(w,h\)/);
  assert.match(video, /Rear legs first: bent, powerful hocks and paws/);
  assert.match(video, /Main torso silhouette: deep chest, tucked waist, strong shoulder and rump/);
  assert.match(video, /Head, wedge-shaped skull, long muzzle and black nose facing right/);
  assert.match(video, /Ears, dark backs and warm inner planes/);
  assert.match(video, /Directional fur strokes across the back, shoulder and cheek/);
  assert.match(video, /drawWolfTestFrame\(w,h\)/);
  assert.match(html, /رسم مستقیم گرگ/);
  assert.doesNotMatch(video.slice(video.indexOf("function drawWolfTestFrame"), video.indexOf("  function drawFrame", video.indexOf("function drawWolfTestFrame"))), /new Image/);
});

test("graphic-only NAVI scenes survive story filtering and reach Canvas drawing", () => {
  assert.match(video, /graphicElements\.length\|\|s\.frame/);
});


test("NAVI Canvas drawing language executes bounded semantic vector commands", () => {
  const start = video.indexOf('case "path":{');
  const end = video.indexOf('case "polygon":', start);
  assert.ok(start >= 0 && end > start);
  const renderer = video.slice(start, end);
  for (const command of ["quadraticCurveTo", "bezierCurveTo", "ellipse", 'op==="M"', 'op==="C"', 'op==="Q"']) {
    assert.ok(renderer.includes(command), "Missing Canvas drawing command: " + command);
  }
  assert.match(video, /element\.commands\.length<=64/);
  assert.match(video, /هر path فقط باید commands قابل‌اجرای Canvas داشته باشد/);
  assert.match(video, /آرایه‌ای ۲ تا ۶۴ فرمانی که با M آغاز می‌شود/);
  assert.match(video, /هیچ JavaScript خام، eval/);
  assert.doesNotMatch(renderer, /eval\(|new Function|fetch\(/);
});


test("NAVI graphic experiment renders on an isolated canvas without mutating video scenes", () => {
  const start = video.indexOf("function finishNaviGraphicTest(message)");
  const end = video.indexOf('  $("navaVideoAskNavi")?.addEventListener', start);
  assert.ok(start >= 0 && end > start);
  const experiment = video.slice(start, end);
  assert.match(experiment, /function validateNaviGraphicTestPlan/);
  assert.match(experiment, /function showNaviGraphicTest/);
  assert.match(experiment, /document\.createElement\("canvas"\)/);
  assert.match(experiment, /plan\.scenes\.length<1\|\|plan\.scenes\.length>4/);
  assert.match(experiment, /هر برداشت باید دست‌کم یک مسیر در graphicElements/);
  assert.match(experiment, /Normalize optional shadow values/);
  assert.match(experiment, /shadow\.blur=bounded/);
  assert.match(experiment, /graphicTestRepairAttempted/);
  assert.match(experiment, /پاسخ اول قابل‌نمایش نبود/);
  assert.match(experiment, /graphicTest:true/);
  assert.match(experiment, /یک بار در حال اصلاح ساختار/);
  assert.ok(experiment.includes("command.op??command.command??command.action??command.type"));
  assert.match(experiment, /function normalizeNaviGraphicPathCommands/);
  assert.ok(experiment.includes("command.op??command.command??command.action??command.type"));
  assert.ok(experiment.includes("element.points"));
  assert.ok(experiment.includes("els.forEach(normalizeNaviGraphicPathCommands)"));
  assert.ok(experiment.includes("element.points"));
  assert.doesNotMatch(experiment, /storyCards\(|drawFrame\(|updateReady\(|addStoryBtn/);
});

test("isolated NAVI graphic test distinguishes missing plans from invalid scene counts", () => {
  const start = video.indexOf("  function validateNaviGraphicTestPlan");
  const end = video.indexOf("  function showNaviGraphicTest", start);
  assert.ok(start >= 0 && end > start);
  const validator = video.slice(start, end);
  assert.match(validator, /if\(!plan\)return "هیچ طرحی از پاسخ دریافت نشد/);
  assert.match(validator, /if\(plan\.schema!==.*طرح دریافتی باید بین یک تا چهار برداشت تصویری داشته باشد/);
});

test("isolated NAVI graphic test extracts plans nested in provider envelopes", () => {
  const start = video.indexOf("  function applyNaviGraphicTestReply");
  const end = video.indexOf('  naviGraphicTestBtn?.addEventListener', start);
  assert.ok(start >= 0 && end > start);
  const parser = video.slice(start, end);
  assert.match(parser, /const findPlan=\(value,depth=0\)=>/);
  assert.match(parser, /planKeys=\["reply","scenePlan","videoPlan","plan","payload","data","result","response","output","content","text"\]/);
  assert.match(parser, /value\.schema==="nava\.video\.scene-plan\.v1"&&Array\.isArray\(value\.scenes\)/);
  assert.match(parser, /findPlan\(reply\)/);
});

test("isolated NAVI graphic preview executes layered Canvas surface styling", () => {
  const start = video.indexOf("  function showNaviGraphicTest(plan)");
  const end = video.indexOf("  function applyNaviGraphicTestReply", start);
  assert.ok(start >= 0 && end > start);
  const renderer = video.slice(start, end);
  assert.match(renderer, /createLinearGradient/);
  assert.match(renderer, /el\.fillGradient/);
  assert.match(renderer, /el\.strokeColor/);
  assert.match(renderer, /el\.shadow/);
  assert.match(renderer, /quadraticCurveTo/);
  assert.match(renderer, /bezierCurveTo/);
  assert.match(renderer, /painter's order/);
});

test("isolated NAVI graphic test validates optional gradients, shadows and edge styling", () => {
  assert.match(video, /el\.fillGradient!==undefined/);
  assert.match(video, /el\.shadow!==undefined/);
  assert.match(video, /el\.strokeColor!==undefined/);
  assert.match(module, /کتاب باید جلد بیرونی/);
  assert.match(module, /کوه باید خط‌الرأس نامنظم/);
  assert.match(module, /ترتیب graphicElements ترتیب نقاشی از عقب به جلو/);
  assert.match(html, /video-studio\.js\?v=canvas-to-video-handoff-20261215-1/);
});


test("no-photo scene planning separates semantic entities and preserves physical spatial relations", () => {
  assert.match(video, /نقشه معنایی موقت بساز/);
  assert.match(video, /بازیگر، ابزار، شیء موردِ کار، سطح نگهدارنده و محیط/);
  assert.match(video, /رابطه‌هایی مانند «روی»، «داخل»، «کنار»، «در دست»، «زیر»/);
  assert.match(video, /آشپز کنار اجاق می‌ایستد/);
  assert.match(video, /تخم‌مرغ داخل ماهیتابه قرار می‌گیرد/);
  assert.match(video, /pathها را از عقب به جلو رسم کن/);
});
