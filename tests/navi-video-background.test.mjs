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
    assert.match(html, /video-studio\.js\?v=tutorial-depth-rect-normalize-20261206-1/);
});


test("NAVI object-shaped solid backgrounds normalize to the renderer contract", () => {
  assert.match(video, /background && typeof background === "object" && !Array\.isArray\(background\)/);
  assert.match(video, /backgroundType = String\(background\.type \|\| background\.mode \|\| "solid"\)/);
  assert.match(video, /suppliedColor = String\(background\.color \|\| background\.backgroundColor \|\| ""\)/);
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
  assert.match(video, /const findPlan=\(source,depth=0\)=>/);
  assert.match(video, /typeof parsed\?\.reply===\"string\"/);
  assert.match(video, /typeof parsed\?\.content===\"string\"/);
  assert.match(video, /findPlan\(parsed\.reply,depth\+1\)/);
  assert.match(video, /findPlan\(parsed\.content,depth\+1\)/);
  assert.match(video, /تلاش خودکار .* از ۲/);
});

test("NAVI repairs readable text timing inside exact duration and extends only flexible scenes", () => {
  assert.match(video, /plan\.scenes\.forEach\(scene=>/);
  assert.match(video, /layer\.delay=Number\(delay\.toFixed\(2\)\)/);
  assert.match(video, /if\(!activeNaviRequestedDuration&&Number\(scene\.duration\)<minimumDuration\)/);
  assert.match(video, /const timingIssue=plan\.scenes\.findIndex/);
  assert.match(video, /زمان‌بندی متن صحنه/);
});

test("NAVI lesson prompts require practical steps and do not default to glassmorphism", () => {
  assert.match(video, /آموزش\\s\*\(\?:کامل\|جامع\|مرحله به مرحله\|گام به گام\)/);
  assert.match(video, /glassmorphism اجباری نیست/);
});

test("explicit educational video briefs retain their requested depth instead of collapsing to a title", () => {
  const promptStart = app.indexOf("راهنمای ویژه استودیوی ویدئو");
  const promptEnd = app.indexOf('"پیام کاربر: " + message', promptStart);
  const directorPrompt = app.slice(promptStart, promptEnd);
  assert.match(directorPrompt, /درخواست آموزشی\/آموزش کامل\/روش تهیه یا ساخت/);
  assert.match(directorPrompt, /هرگز به تیتر، شعار، معرفی کوتاه یا موضوع کلی تقلیل نده/);
  assert.match(directorPrompt, /مواد اولیه با مقدار\/واحد روشن/);
  assert.match(directorPrompt, /ترتیب دقیق مراحل/);
  assert.match(directorPrompt, /روش و شدت حرارت/);
  assert.match(directorPrompt, /خطاهای رایج و روش جلوگیری از آن‌ها/);
  assert.match(directorPrompt, /عنوان جذاب فقط عنوان صحنه اول است/);
  assert.match(directorPrompt, /کنترل کیفیت محتوایی انجام بده/);
  assert.match(directorPrompt, /آیا همه مراحل ضروری به ترتیب آمده‌اند؟/);
});

test("NAVI restores the visible creative-brief-to-scenes workflow without topic-specific hardcoding", () => {
  assert.match(video, /فرایند اجباری دوخروجیِ پیوسته/);
  assert.match(video, /creativeBrief باید در JSON برگردد/);
  assert.match(video, /function renderNaviBriefPreview\(brief\)/);
  assert.match(video, /بریف طراحی‌شده توسط NAVI/);
  assert.match(video, /renderNaviBriefPreview\(creativeBrief\)/);
  assert.match(video, /contentOutline/);
  assert.match(video, /creativeBrief کامل با title و purpose و audience/);
  assert.doesNotMatch(video, /مواد لازم زولبیا|دستور پخت زولبیا|مراحل تهیه زولبیا/);
});

test("NAVI photoY values are normalized to the renderer's supported range", () => {
  assert.match(video, /photoY: Number\.isFinite\(Number\(scene\.photoY\)\) \? Math\.min\(0\.40, Math\.max\(0\.16, Number\(scene\.photoY\)\)\) : 0\.28/);
  assert.match(video, /Number\(failed\?\.photoY\)<\.16\|\|Number\(failed\?\.photoY\)>\.40/);
});

test("NAVI video planning keeps the user's topic authoritative and rejects generic creative briefs", () => {
  assert.match(video, /درخواست اصلی کاربر — مرجع نهایی محتوا/);
  assert.match(video, /عنوان‌های عمومی مانند/);
  assert.match(video, /const distinctiveTerms=/);
  assert.match(video, /missingTopicTerms\.length===distinctiveTerms\.length/);
  assert.match(video, /طرح NAVI با موضوع اصلی درخواستت تطبیق ندارد/);
});


test("NAVI applies the detailed-lesson threshold only to explicit full or step-by-step tutorials", () => {
  assert.match(video, /قانون سخت آموزش واقعی/);
  assert.match(video, /هر صحنه آموزشی باید دست‌کم دو لایه متنی مستقل داشته باشد/);
  assert.ok(video.includes('const requestsDetailedInstruction=/(?:آموزش\\s*(?:کامل|جامع|مرحله به مرحله|گام به گام)'));
  assert.doesNotMatch(video, /requestsDetailedInstruction=\/\(\?:آموزش\|آموزشی/);
  assert.match(video, /lessonWordCount<minimumLessonWords\\|\\|lessonLayeredScenes<minimumLayeredScenes/);
  assert.match(video, /طرح آموزشی هنوز فقط تیتر یا خلاصه است/);
});

test("NAVI normalizes the common rectangle graphic alias to the supported rect primitive", () => {
  assert.match(video, /element\.type==="rectangle"\?"rect":element\.type/);
});

test("NAVI normalizes unsupported graphic animation motions before renderer validation", () => {
  assert.match(video, /motion:\["static","float","pulse","draw"\]\.includes\(element\.motion\|\|"static"\)\?/);
  assert.match(video, /element\.motion==="spin"\?"pulse":"static"/);
});

test("ordinary NAVI chat never displays an internal video scene-plan JSON payload", () => {
  assert.match(app, /Internal video scene plans are renderer payloads, never user-facing chat/);
  assert.match(app, /nava\\.video\\.scene-plan\\.v1/);
  assert.match(app, /const humanParts\s*=\s*\[\]/);
  assert.ok(app.includes("options.videoPlan !== true"));
});

test("NAVI recovers missing briefInterpretation metadata without rejecting an otherwise valid plan", () => {
  assert.match(video, /briefInterpretation is supporting metadata, not a renderer prerequisite/);
  assert.match(video, /let briefCopyMode=\["generate","verbatim"\]\.includes\(suppliedBriefInterpretation\.copyMode\)/);
  assert.match(video, /if\(!briefRequiredContent\.length\)briefRequiredContent=\[creativeBrief\.keyMessage\|\|creativeBrief\.title\]/);
  assert.match(video, /const briefProductionDirectives=Array\.isArray\(suppliedBriefInterpretation\.productionDirectives\)/);
  assert.match(video, /plan\.briefInterpretation=briefInterpretation/);
  assert.doesNotMatch(video, /ناوی باید ابتدا نوع درخواست، محتوای لازم و دستورهای تولید را در تحلیل بریف تفکیک کند؛ طرح برای بازطراحی بازگردانده می‌شود/);
});


test("NAVI automatic typography stays readable and never cycles into decorative Persian fonts", () => {
  assert.match(video, /layer\.font!=="auto"\?layer\.font:"Tahoma, sans-serif"/);
  assert.doesNotMatch(video, /\["Tahoma, sans-serif","IranNastaliq, serif","Dima Shekasteh, serif"\]/);
});

test("NAVI video text layout keeps every wrapped line and adapts font size for long copy", () => {
  assert.match(video, /let lines=wrapAtCurrentSize\(\)/);
  assert.match(video, /while\(lines\.length>12&&fontSize>/);
  assert.match(video, /const shown=lines,blockHeight=shown\.length\*lineH/);
  assert.doesNotMatch(video, /lines\.slice\(0,6\)/);
});

test("NAVI vector graphics support composed infographic cards and visual connectors", () => {
  for (const type of ["panel","badge","connector","hexagon","check","star"]) {
    assert.ok(video.includes(`case "${type}"`), `Missing Canvas renderer for ${type}`);
    assert.ok(video.includes(`"${type}"`), `Missing validation support for ${type}`);
  }
  assert.match(video, /حداقل یک پنل یا کارت اطلاعاتی با سلسله‌مراتب بصری بساز/);
});
