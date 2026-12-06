import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const video = readFileSync(new URL("../video-studio.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("NAVI video creation runs in the background without opening or writing to chat", () => {
  const requestBlock = video.match(/\$\("navaVideoAskNavi"\)[\s\S]*?\n\s*\}\);/)?.[0] || "";
  assert.ok(requestBlock.includes("navaVideoNaviRequest"));
  assert.doesNotMatch(requestBlock, /openNaviAssistant/);
  assert.match(app, /let requestThreadId = isHomePage \|\| options\.videoPlan === true \|\| storyPlan \|\| seoReport \|\| seoStrategy \|\| seoAction \|\| seoContentQa \? "" : naviActiveThreadId/);
  assert.match(app, /history: isHomePage \|\| options\.videoPlan === true \|\| storyPlan \|\| seoReport \|\| seoStrategy \|\| seoAction \|\| seoContentQa \? \[\] : naviHistory\.slice/);
  assert.match(app, /if \(options\.videoPlan !== true && !storyPlan && !seoReport && !seoStrategy && !seoAction\) \{[\s\S]{0,800}else \{\s*showNaviReply\("در حال دریافت پاسخ از ناوی/);
  assert.match(app, /The video studio owns this task's progress and result panel; never render it in chat/);
  assert.match(app, /if \(options\.videoPlan === true\) \{[\s\S]*?AbortError[\s\S]*?nava:navi-error/);
  assert.match(app, /setTimeout\(\(\) => videoPlanAbortController\.abort\(\), 75000\)/);
});

test("NAVI video plans still trigger automatic validation, repair, and local result feedback", () => {
  assert.match(video, /nava:navi-reply/);
  assert.match(video, /nava:navi-error/);
  assert.match(video, /ناوی در حال بازبینی و اصلاح خودکار آن است/);
  assert.match(video, /function resultStatusNavi\(message\)[\s\S]*?navaVideoNaviResult/);
  assert.match(video, /طرح اختصاصی ناوی با موفقیت اعمال شد/);
});

test("NAVI keeps the active studio context when restoring a guest's return form", () => {
  const restore = app.match(/function restoreNavaReturnContext\(\)\s*\{[\s\S]*?\n\}/)?.[0] || "";
  assert.ok(restore.includes("syncNaviStudioContextFromActivePage()"));
  assert.equal((restore.match(/showPage\(pending\.pageId\)/g) || []).length, 1);
  assert.ok(restore.indexOf("showPage(pending.pageId)") < restore.indexOf("syncNaviStudioContextFromActivePage()"));
});

test("NAVI retry status remains in scope when a scene plan cannot be applied", () => {
  const start = video.indexOf('window.addEventListener("nava:navi-reply"');
  const end = video.indexOf('manualMotionInput?.addEventListener', start);
  assert.ok(start >= 0 && end > start, "Could not locate the NAVI scene-plan reply handler.");
  const handler = video.slice(start, end);
  assert.match(handler, /let applied=false,applyError="",retryStatus=""/, "Retry status must be declared in the outer reply-handler scope.");
  assert.match(handler, /retryStatus="طرح اولیه نیاز به اصلاح داشت/, "The automatic-repair status must be assigned in that outer scope.");
  assert.doesNotMatch(handler, /const retryStatus=/, "Retry status must not be block-scoped inside the repair-only condition.");
  assert.match(handler, /validationDetail!==retryStatus/, "The final error path must safely compare the validation detail with the retry status.");
});

test("live page loads the cache-busted NAVI video background normalization fix", () => {
    assert.match(html, /video-studio\.js\?v=navi-director-contract-20261206-2/);
});


test("NAVI object-shaped solid backgrounds normalize to the renderer contract", () => {
  assert.match(video, /background && typeof background === "object" && !Array\.isArray\(background\)/);
  assert.match(video, /backgroundType = String\(background\.type \|\| background\.mode \|\| "solid"\)/);
  assert.match(video, /suppliedColor = String\(background\.color \|\| background\.backgroundColor \|\| background\.primaryColor \|\| ""\)/);
  assert.match(video, /background = \["default","black","light","warm","solid","gradient"\]\.includes\(backgroundType\)/);
});

test("no-photo video scenes support topic-matched built-in Canvas illustrations", () => {
  const symbols = ["runner","dumbbell","barbell","yoga","ball","book","brain","leaf","chart","lightbulb","globe","puzzle","palette","image","code","wifi","ruler","gear","carrot","jar","cookingpot","apple","bread","cup","utensils","plane","suitcase","map","car","house","school","graduationcap","microscope","atom","stethoscope","heart","tooth","medicine","camera","music","microphone","film","shoppingcart","wallet","bank","plant","flower","sun","cloud","moon","water","mountain","trophy","clock","calendar","phone","laptop","lock","shield","people","handshake","megaphone"];
  for (const symbol of symbols) {
    assert.ok(video.includes(`element.symbol==="${symbol}"`), `Missing Canvas vector renderer for ${symbol}`);
    assert.ok(video.includes(`"${symbol}"`), `Missing allowed symbol ${symbol}`);
  }
  assert.match(video, /if\(story\.length&&activeStory&&!usableImages\.length\)drawNaviGraphicFallback\(activeStoryIndex,activeStory,storyLocal\)/);
  assert.match(video, /graphicElements\.length<3\|\|graphicElements\.length>16/);
  assert.match(video, /نزدیک‌ترین تصویرک معنایی را انتخاب کن/);
  assert.match(video, /style==="glass"/);
  assert.match(video, /rgba\(255,255,255,\.46\)/);
  assert.match(video, /"glass"/);
  assert.match(app, /artDirection=glass/);
  assert.match(app, /کارت‌های شیشه‌ای نیمه‌شفاف/);
  assert.match(app, /کتابخانهٔ تصویری برداری داخلی/);
  assert.match(app, /از سرویس تولید تصویر\/ویدئو، مدل تصویرساز/);
});


test("NAVI video treats JSON parse and runtime plan failures as repairable before stopping", () => {
  const handler = video.slice(video.indexOf('window.addEventListener("nava:navi-reply"'), video.indexOf('manualMotionInput?.addEventListener'));
  assert.match(handler, /if\(!applied&&naviPlanRetryCount<2/);
  assert.match(video, /پاسخ NAVI به JSON معتبرِ طرح صحنه تبدیل نشد/);
  assert.match(video, /activeNaviPlanPrompt/);
  assert.match(video, /تلاش خودکار .* از ۲/);
});

test("NAVI video checks readable text timing before applying a scene plan", () => {
  assert.match(video, /const timingIssue=plan\.scenes\.findIndex/);
  assert.match(video, /minimumVisible=Math\.max\(1\.8,words\/3\.1\)/);
  assert.match(video, /زمان نمایش متن در صحنه/);
});

test("NAVI lesson prompts require practical steps and do not default to glassmorphism", () => {
  assert.match(video, /آموزش کامل و عملی ارائه کن/);
  assert.match(video, /glassmorphism اجباری نیست/);
});


test("NAVI scene-plan parser scans past unrelated JSON and accepts the actual scene-plan payload", () => {
  assert.match(video, /Scan every balanced object instead of abandoning the whole reply/);
  assert.match(video, /parsed\?\.schema==="nava\.video\.scene-plan\.v1"/);
});

test("NAVI design vocabulary is normalized into executable renderer graphics instead of rejecting the scene", () => {
  assert.match(video, /graphicTypeAliases = \{ card: "rect", panel: "rect", pill: "rect", shape: "rect", ellipse: "circle", connector: "line", path: "line" \}/);
  assert.match(video, /if \(rawType === "shape"\)/);
  assert.match(video, /graphicMotionAliases = \{ "fade-in": "draw", "fade-out": "draw", "scale-in": "pulse", bounce: "float", spin: "pulse", drift: "float", reveal: "draw", none: "static" \}/);
  assert.match(video, /graphicElements: safeGraphicElements/);
  assert.match(video, /background\.primaryColor/);
});

test("NAVI creative prompt and renderer agree that semantic icons are valid graphic elements", () => {
  assert.match(video, /type می‌تواند یکی از rect\/bar\/circle\/dot\/line\/arc\/triangle\/diamond\/grid\/arrow یا icon باشد/);
  assert.match(video, /در هر صحنه بدون عکس حداقل یک icon واقعاً مرتبط با موضوع لازم است/);
});

test("NAVI does not accept an automatically chosen four-second clip as a complete video", () => {
  assert.match(video, /مدت کل نباید کمتر از ۸ ثانیه باشد/);
  assert.match(video, /if\(!requestedDuration&&plannedDuration<8\)/);
});

test("live page loads the NAVI director contract update without stale cached video code", () => {
  assert.match(html, /video-studio\.js\?v=navi-director-contract-20261206-2/);
});
