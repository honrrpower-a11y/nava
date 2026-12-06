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
  assert.match(video, /artDirection/);
  assert.match(video, /style==="glass"/);
  assert.match(video, /Canvas/);
  assert.doesNotMatch(app, /راهنمای ویژه استودیوی ویدئو: تو خودت کارگردان/);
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

test("video requests bound auxiliary image reports so photos do not overflow the 30k prompt budget", () => {
  assert.match(video, /String\(scene\.analysis\?\.report\|\|"تحلیل محلی در دسترس نیست\."\)\.slice\(0,900\)/);
  assert.match(video, /String\(referenceSummary\|\|"نمونه مرجعی ارائه نشده است\."\)\.slice\(0,1200\)/);
});

test("video planning uses one dedicated prompt while ordinary NAVI chat stays conversational", () => {
  assert.match(app, /options\.videoPlan === true \? "" : selectedService === "ویدئو و صدا"/);
  assert.match(app, /در گفت‌وگوی عادی داخل استودیوی ویدئو[\s\S]*طرح صحنه، JSON یا فرایند تولید را آغاز نکن/);
  assert.match(video, /قانون سخت آموزش واقعی/);
  assert.match(video, /مواد و مقدارها\/واحدها/);
  assert.match(video, /همه مراحل را به همان ترتیب/);
  assert.match(video, /دستور اجرایی مشخص/);
  assert.match(video, /فقط یک شیء JSON معتبر با schema دقیق nava\.video\.scene-plan\.v1/);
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

test("NAVI only requires exact verbatim copy when the user explicitly asks for unchanged wording", () => {
  assert.ok(video.includes('const requestsVerbatimCopy=/(?:عیناً|بدون تغییر|همین متن|متن زیر|کلمه به کلمه|عین عبارت|متن دقیق|دقیقاً همین عبارت|همین عبارت)/.test(originalBrief);'));
  assert.match(video, /briefCopyMode==="verbatim"&&\(!briefVerbatimText\.trim\(\)\|\|!requestsVerbatimCopy\)/);
  assert.match(video, /صرف ارائه فهرست مراحل، جمله راهنما یا ترتیب نکته‌ها درخواست verbatim نیست/);
  assert.match(video, /if\(briefInterpretation\.copyMode==="verbatim"\)/);
});

test("NAVI video font choices match loaded fonts and the renderer accepts every exposed family", () => {
  const fontValues = ["Arial, sans-serif","Tahoma, sans-serif","Georgia, serif","Courier New, monospace","system-ui, sans-serif","'Vazirmatn',sans-serif","'Noto Naskh Arabic',serif","'Gulzar',serif","'IranNastaliq',serif","'Dima Shekasteh',serif"];
  const allowed = video.match(/font:\[([^\]]+)\]/)?.[1] || "";
  for (const value of fontValues) {
    assert.ok(allowed.includes(JSON.stringify(value)), "NAVI scene-plan validator must accept " + value);
    assert.ok(video.includes(JSON.stringify(value)), "The layer editor and renderer must expose " + value);
  }
  assert.match(video, /document\.fonts\.load/);
  assert.match(video, /layer\.font=auto\|Arial, sans-serif\|Tahoma, sans-serif\|Georgia, serif/);
});

test("NAVI photo treatments are all validated, prompted, and executed by the Canvas renderer", () => {
  const treatments = ["natural","cinematic","monochrome","warm","cool","vivid","muted","matte","dreamy","noir","vintage","faded","high-contrast"];
  const allowed = video.match(/photoTreatment:\[([^\]]+)\]/)?.[1] || "";
  const filterBlock = video.match(/treatmentFilter=\(\{([\s\S]*?)\}\)\[treatment\]/)?.[1] || "";
  for (const treatment of treatments) {
    assert.ok(allowed.includes(JSON.stringify(treatment)), "NAVI must accept photo treatment " + treatment);
    if (treatment !== "natural") assert.ok(filterBlock.includes(treatment === "high-contrast" ? '"high-contrast":' : treatment + ":"), "Canvas renderer must execute photo treatment " + treatment);
  }
  assert.match(video, /photoTreatment را نیز از natural\/cinematic\/monochrome\/warm\/cool\/vivid\/muted\/matte\/dreamy\/noir\/vintage\/faded\/high-contrast/);
});

test("NAVI art directions map to distinct Canvas-rendered design systems", () => {
  const styles = ["neon","paper","retro","blueprint","brutalist"];
  const allowed = video.match(/artDirection:\[([^\]]+)\]/)?.[1] || "";
  for (const style of styles) {
    assert.ok(allowed.includes(JSON.stringify(style)), "NAVI must accept art direction " + style);
    assert.ok(video.includes('style==="' + style + '"'), "Canvas renderer must implement art direction " + style);
  }
  assert.match(video, /artDirection را از none\/cinematic\/editorial\/poster\/luxury\/tech\/organic\/documentary\/minimal\/glass\/neon\/paper\/retro\/blueprint\/brutalist/);
});

test("NAVI carrot graphic is a filled, tapered botanical illustration with a leafy crown", () => {
  const carrot = video.match(/else if\(element\.symbol==="carrot"\)\{[\s\S]*?ctx\.restore\(\);\s*\}/)?.[0] || "";
  assert.ok(carrot.includes("rootGradient"), "Carrot body must use a filled orange gradient");
  assert.ok(carrot.includes("bezierCurveTo"), "Carrot body must have a tapered illustrated silhouette");
  assert.ok(carrot.includes("leaf("), "Carrot must include drawn leaves, not decorative spikes");
  assert.ok(carrot.includes("#39a95d") && carrot.includes("#4fbd69"), "Leaf crown must use distinct green tones");
  assert.ok(carrot.includes("root marks") && carrot.includes("rgba(255,235,174,.85)"), "Carrot must include small root details and a highlight");
});
