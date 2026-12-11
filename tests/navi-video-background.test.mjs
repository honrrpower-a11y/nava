import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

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
  assert.match(app, /setTimeout\(\(\) => videoPlanAbortController\.abort\(\), 110000\)/);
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
    assert.match(html, /video-studio\.js\?v=navi-video-contract-20261212-1/);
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
  assert.match(video, /graphicElements\.length<4\|\|graphicElements\.length>16/);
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
  assert.match(video, /for\(const key of \["reply","content","text","data","result","response","output"\]\)/);
  assert.match(video, /findPlan\(value,depth\+1\)/);
  assert.match(video, /تلاش .* از ۲ پس از مکث/);
});

test("NAVI redistributes exact requested duration to fit readable text timing across scenes", () => {
  assert.ok(video.includes("const exactTimingTotal="));
  assert.ok(video.includes("const timingMinimums=plan.scenes.map(scene=>"));
  assert.ok(video.includes("const minimumTotal=timingMinimums.reduce"));
  assert.ok(video.includes("if(minimumTotal>exactTimingTotal+.01)"));
  assert.ok(video.includes("const weights=plan.scenes.map"));
  assert.ok(video.includes("scene.duration=duration"));
  assert.ok(video.includes("زمان‌بندی متن صحنه"));
  assert.ok(video.includes("NAVI باید جمله‌ها را کوتاه‌تر کند تا خوانایی حفظ شود"));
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
  assert.match(video, /creativeBrief را کامل نگه دار و همه فیلدهای الزامی title و purpose و audience/);
  assert.doesNotMatch(video, /مواد لازم زولبیا|دستور پخت زولبیا|مراحل تهیه زولبیا/);
});

test("NAVI photoY values are normalized to the renderer's supported range", () => {
  assert.match(video, /photoY: Number\.isFinite\(Number\(scene\.photoY\)\) \? Math\.min\(0\.40, Math\.max\(0\.16, Number\(scene\.photoY\)\)\) : 0\.28/);
  assert.match(video, /Number\(failed\?\.photoY\)<\.16\|\|Number\(failed\?\.photoY\)>\.40/);
});

test("NAVI video planning keeps the submitted topic authoritative and rejects off-topic creative briefs", () => {
  assert.match(video, /درخواست اصلی کاربر — مرجع نهایی محتوا/);
  assert.match(video, /عنوان‌های عمومی مانند/);
  assert.match(video, /activeNaviOriginalBrief=userBrief/);
  assert.match(video, /const distinctiveTerms=/);
  assert.match(video, /const requiredMatches=/);
  assert.match(video, /topicCoverage<0\.45/);
  assert.match(video, /!coreTopicMatch\|\|matchedTopicTerms\.length<requiredMatches\|\|topicCoverage<0\.45/);
  assert.match(video, /طرح NAVI با موضوع بریف اصلی هم‌خوانی کافی ندارد/);
});


test("NAVI applies the detailed-lesson threshold only to explicit full or step-by-step tutorials", () => {
  assert.match(video, /قانون سخت آموزش واقعی/);
  assert.match(video, /هر صحنه آموزشی باید دست‌کم دو لایه متنی مستقل داشته باشد/);
  assert.ok(video.includes('const requestsDetailedInstruction=/(?:آموزش\\s*(?:کامل|جامع|مرحله به مرحله|گام به گام)'));
  assert.doesNotMatch(video, /requestsDetailedInstruction=\/\(\?:آموزش\|آموزشی/);
  assert.match(video, /lessonWordCount<minimumLessonWords\\|\\|lessonLayeredScenes<minimumLayeredScenes/);
  assert.match(video, /طرح آموزشی هنوز فقط تیتر یا خلاصه است/);
});

test("NAVI normalizes common card and shape graphic aliases to supported primitives", () => {
  assert.match(video, /rectangle:"rect",card:"rect",ellipse:"circle",oval:"circle"/);
  assert.match(video, /rawType==="shape"\?/);
});

test("NAVI normalizes unsupported graphic animation motions before renderer validation", () => {
  assert.match(video, /\["static","float","pulse","draw"\]\.includes\(rawSound\)/);
  assert.match(video, /rawSound==="spin"\?"pulse":"static"/);
});

test("NAVI accepts sound cues already implemented by the audio renderer", () => {
  assert.match(video, /imageSound:\["none","page-turn","whoosh","shutter","sparkle","impact","click","chime","rustle","pop","type","notification","alert","computer","web","virtual","social","ai","robot","network","message","glitch"\]/);
});

test("NAVI normalizes unsupported semantic icon aliases before renderer validation", () => {
  assert.match(video, /coffee:"cup",smartphone:"phone",mobile:"phone"/);
  assert.match(video, /element\.symbol = aliases\[symbol\] \|\| symbol/);
  assert.match(video, /Unknown subjects must not be misrepresented as a lightbulb/);
});

test("NAVI repairs missing no-photo graphic icons and minimum primitives without another model round-trip", () => {
  assert.match(video, /Deterministically repair incomplete no-photo graphics before validation/);
  assert.match(video, /Do not inject a generic icon when the subject has no matching illustration/);
  assert.match(video, /for \(const shape of safeShapes\)/);
  assert.ok(video.indexOf("scene.graphicElements = elements.slice(0, 16);") < video.indexOf("گرافیک صحنه بدون عکس پس از ترمیم خودکار هنوز کامل نیست"), "No-photo graphics must be repaired before completeness validation.");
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


test("dedicated video plans do not duplicate shared studio and image context into the 30k message budget", () => {
  assert.match(app, /const contextualMessage = \[/);
  assert.match(app, /const finalMessage = options\.videoPlan === true \? message : contextualMessage/);
  assert.match(app, /messageCharacters: finalMessage\.length/);
  assert.match(app, /imageCount: visionImages\.length/);
  assert.match(app, /message: finalMessage/);
  assert.match(app, /images: options\.videoPlan === true \? visionImages/);
});


test("video plans enforce the worker message ceiling before sending", () => {
  assert.match(app, /options\.videoPlan === true && finalMessage\.length > 30000/);
  assert.match(app, /دستور ویدئو پس از افزودن بریف از سقف ۳۰٬۰۰۰ نویسه عبور کرده است/);
});


test("NAVI generated Persian text uses contextual font selection and readable timing", () => {
  assert.match(video, /const VIDEO_FONT_STACKS=/);
  assert.match(video, /function resolveVideoLayerFont/);
  assert.match(video, /async function preloadVideoFonts/);
  assert.match(video, /await preloadVideoFonts\(renderStory\)/);
  assert.match(video, /await preloadVideoFonts\(previewStory\)/);
  assert.match(video, /requested!=="auto"/);
  assert.match(video, /const educational=/);
  assert.match(video, /const poetic=/);
  assert.match(video, /const calmNature=/);
  assert.match(video, /Noto Nastaliq Urdu/);
  assert.match(video, /Gulzar/);
  assert.ok(video.includes("Math.max(2.4,words/2.4)"));
  assert.match(video, /حداکثر حدود ۲٫۴ کلمه در ثانیه/);
  assert.match(video, /resolveVideoLayerFont/);
});

test("automatic video typography assigns stable layer indices and avoids repeating the same font in adjacent scenes", () => {
  assert.match(video, /Number\.isInteger\(layer\?\.layerIndex\)\?layer\.layerIndex/);
  assert.match(video, /Number\.isInteger\(scene\?\.sceneIndex\)\?scene\.sceneIndex/);
  assert.match(video, /previousByRole=new Map\(\)/);
  assert.match(video, /previousStack&&pool\.length>1/);
  assert.match(video, /layer\.resolvedFontStack=stack/);
});

test("video font loading checks each real family at its supported weight and never globally forces Vazirmatn", () => {
  assert.match(video, /const VIDEO_FONT_WEIGHTS=/);
  assert.match(video, /const VIDEO_FONT_FALLBACKS=/);
  assert.match(video, /document\.fonts\.load\(spec,sample\)/);
  assert.match(video, /document\.fonts\.check\(spec,sample\)/);
  assert.match(video, /videoFontWeight\(layerFont\)/);
  assert.doesNotMatch(video, /layers\.forEach\(layer=>\{layer\.resolvedFontStack=VIDEO_FONT_STACKS\.Vazirmatn;\}\)/);
});

test("NAVI video font selection distinguishes artistic, nostalgic, emotional, nature, and educational scenes", () => {
  assert.match(video, /const normalizeVideoFontText=/);
  assert.match(video, /const sceneMood=normalizeVideoFontText\(\[/);
  assert.match(video, /scene\?\.photoTreatment/);
  assert.match(video, /scene\?\.creativeDirection/);
  assert.match(video, /scene\?\.visualDescription/);
  assert.match(video, /scene\?\.analysis\?\.report/);
  assert.match(video, /const educational=/);
  assert.match(video, /const poetic=/);
  assert.match(video, /const nostalgic=/);
  assert.match(video, /const fineArt=/);
  assert.match(video, /const cinematic=/);
  assert.match(video, /const calmNature=/);
  assert.match(video, /if\(poetic&&titleLike&&short\)/);
  assert.match(video, /if\(!short\|\|!titleLike\)pool=pool\.filter/);
  assert.match(video, /Decorative faces are restricted to short headline roles/);
  assert.match(video, /layerIndex/);
  assert.match(video, /requested!==\"auto\"/);
});

test("NAVI no-photo scenes use scene-local semantic graphics without injecting unrelated icons", () => {
  assert.match(video, /const sceneContext = normalizeSemanticText/);
  assert.match(video, /creativeBrief\.contentOutline\?\.\[sceneIndex\]/);
  assert.doesNotMatch(video, /\.\.\.\(creativeBrief\.contentOutline \|\| \[\]\)/);
  assert.match(video, /findSemanticSymbols\(sceneContext\)/);
  assert.match(video, /findSemanticSymbols\(briefContext\)/);
  assert.match(video, /نماد هر صحنه را فقط از مفهوم همان صحنه/);
  assert.match(video, /The scene's semantic subject is authoritative/);
  assert.match(video, /const matchingIcons = existingIcons\.filter/);
  assert.match(video, /existingIcons\[0\]\.symbol = semanticSymbols\[0\]/);
  assert.match(video, /existingIcons\.slice\(1\)/);
  assert.doesNotMatch(video, /semanticSymbols\.forEach/);
  assert.match(video, /else if \(elements\.length < 13\)/);
  assert.match(video, /type: "icon", symbol: semanticSymbols\[0\], x: 78, y: 22/);
});

test("NAVI normalizes unsupported decorative star symbols before scene validation", () => {
  assert.match(video, /sparkle:"sun",star:"trophy",stars:"trophy"/);
  assert.match(video, /sparkle به sun و star\/stars به trophy/);
  assert.match(video, /هرگز از sparkle یا star به‌عنوان symbol استفاده نکن/);
});

test("NAVI and manual video text expose smart and manual Persian font choices", () => {
  assert.match(video, /<option value="auto">انتخاب هوشمند NAVI/);
  for (const font of ["Vazirmatn","Noto Naskh Arabic","Gulzar","Noto Nastaliq Urdu","Lalezar","Tahoma, sans-serif"]) {
    assert.ok(video.includes(font), "Missing supported font: " + font);
  }
  assert.match(video, /select\.value="auto"/);
  assert.match(html, /<select id="navaVideoFont">/);
  assert.match(html, /Gulzar|Noto Nastaliq Urdu|Noto Naskh Arabic/);
  assert.match(html, /family=Noto\+Nastaliq\+Urdu/);
  assert.match(html, /family=Lalezar/);
});

test("NAVI maps context-specific digital sounds to licensed local OGG assets in preview and MP4 export", () => {
  const manifest = JSON.parse(readFileSync(new URL("../assets/navi-sounds/manifest.json", import.meta.url), "utf8"));
  assert.equal(manifest.license, "CC0-1.0");
  assert.equal(manifest.sounds.length, 10);
  for (const id of ["ui-click", "ui-confirm", "ui-error", "ui-glitch", "computer-noise-1", "computer-noise-2", "digital-rise", "digital-power", "digital-blip", "digital-two-tone"]) {
    const sound = manifest.sounds.find(item => item.id === id);
    assert.ok(sound, "Missing sound manifest entry: " + id);
    assert.ok(sound.path.endsWith(".ogg"));
    assert.equal(sound.license, "CC0-1.0");
    const bytes = readFileSync(new URL("../" + sound.path, import.meta.url));
    assert.equal(bytes.toString("ascii", 0, 4), "OggS", "Invalid OGG file: " + id);
  }
  for (const type of ["notification", "alert", "computer", "web", "virtual", "social", "ai", "robot", "network", "message", "glitch"]) {
    assert.ok(video.includes(type), "Missing semantic sound type: " + type);
  }
  assert.match(video, /naviSoundTypeMap=\{/);
  assert.match(video, /preloadNaviSoundEffects\(story\)/);
  assert.match(video, /preloadNaviSoundEffects\(renderStory\)/);
  assert.match(video, /audioContext\.decodeAudioData/);
  assert.match(video, /assetBuffer\.getChannelData\(0\)/);
});


test("NAVI accepts soundEffect as an alias for the canonical imageSound field", () => {
  assert.match(video, /const requestedImageSound=scene\.imageSound\?\?scene\.soundEffect/);
  assert.match(video, /allowed\.imageSound\.includes\(requestedImageSound\)/);
  assert.match(video, /imageSound: activeNaviCreativeDefaults\.imageSound \? enumValue\(requestedImageSound, allowed\.imageSound, "none"\)/);
  assert.match(video, /requestedImageSoundReason=scene\.imageSoundReason\?\?scene\.soundEffectReason/);
});


test("NAVI repairs omitted core brief content instead of retrying only technical fields", () => {
  const start = video.indexOf('const repairPrompt=');
  const end = video.indexOf('if(window.navaVideoNaviRequest({message:repairPrompt', start);
  assert.ok(start >= 0 && end > start, "Could not locate the automatic repair prompt.");
  const prompt = video.slice(start, end);
  assert.match(prompt, /محتوای اصلی/);
  assert.match(prompt, /creativeBrief\.contentOutline/);
  assert.match(prompt, /لایه کوتاه و خوانا/);
  assert.match(prompt, /دستور تولیدی را به متن روی تصویر تبدیل نکن/);
});

test("NAVI retries transient service and rate-limit errors with bounded backoff", () => {
  const start = video.indexOf('window.addEventListener("nava:navi-error"');
  const end = video.indexOf('window.addEventListener("nava:navi-reply"', start);
  assert.ok(start >= 0 && end > start, "Could not locate the NAVI error handler.");
  const handler = video.slice(start, end);
  assert.match(handler, /const rateLimited=\/\(\?:429\|rate\.\?limit\|too many requests\|محدودیت درخواست\|تعداد درخواست\)\/i\.test\(message\)/);
  assert.match(handler, /rateLimited\?\(naviPlanRetryCount===1\?30000:60000\)/);
  assert.match(handler, /naviPlanRetryCount<2/);
  assert.match(handler, /setTimeout\(\(\)=>/);
  assert.match(handler, /if\(!smartAutoBuild\)return/);
  assert.match(handler, /درخواست و عکس‌ها حفظ شده‌اند/);
});

test("NAVI accepts semantic graphic symbols backed by bundled Fluent Emoji assets", () => {
  const validator = video.slice(video.indexOf("const graphicElements=Array.isArray(scene.graphicElements)"), video.indexOf("const hasText=scene.layers", video.indexOf("const graphicElements=Array.isArray(scene.graphicElements)")));
  assert.match(validator, /supportedIconSymbols\.has\(element\.symbol\)/);
  assert.match(video, /item\?\.format===\"png\"/);
  assert.doesNotMatch(video, /\[\"png\",\"svg\"\]\.includes\(item\?\.format\)/);
  for (const symbol of ["running-shoe", "running-shirt", "red-heart", "stopwatch", "timer-clock", "anatomical-heart", "herb", "seedling", "potted-plant", "chart-increasing", "fork-and-knife", "mountain", "brain", "sun", "leaf"]) {
    assert.ok(video.includes(`"${symbol}":"${symbol}"`) || video.includes(`${symbol}:"${symbol}"`), `Missing bundled illustration mapping for ${symbol}`);
  }
});


test("no-photo graphic renderer suppresses dominant opaque dark panels but preserves small accents", () => {
  assert.match(video, /const isFilledPanel=\(element\.type==="rect"\|\|element\.type==="bar"\)&&element\.filled!==false/);
  assert.match(video, /panelArea>=520&&rawOpacity>=\.38&&luminance<\.30/);
  assert.match(video, /پنل یا مستطیل سیاه\/تیره و ماتِ بزرگ پشت متن نساز/);
  assert.match(video, /if\(isFilledPanel&&panelArea>=520&&rawOpacity>=\.38&&luminance<\.30\)return/);
});


test("video brief typography directives stay local to the named section instead of changing every text layer", () => {
  assert.match(video, /هر خط یا بند می‌تواند یک درخواست جدا باشد/);
  assert.match(video, /globalTypography=/);
  assert.match(video, /partialTypographyTarget=/);
  assert.match(video, /if\(partialTypographyTarget&&\(cardIndex!==0\|\|li!==0\)\)return/);
  assert.match(video, /choose\(layer\.querySelector\("\[data-layer-font\]"\),"Noto Nastaliq Urdu"\)/);
  assert.match(video, /choose\(layer\.querySelector\("\[data-layer-orientation\]"\),"vertical"\)/);
});


test("NAVI video brief requires professional visual and typography direction and displays both", () => {
  assert.match(video, /"visualDirection","typographyDirection"/);
  assert.match(video, /add\("کارگردانی هنری",brief\.visualDirection\)/);
  assert.match(video, /add\("منطق تایپوگرافی و انتخاب فونت",brief\.typographyDirection\)/);
  assert.match(video, /creativeBrief باید دو فیلد مستقل visualDirection و typographyDirection داشته باشد/);
});

test("NAVI video rejects production instructions leaking into visible scene copy", () => {
  assert.match(video, /leakedProductionPatterns/);
  assert.match(video, /در متن صحنه‌ها دستورهای تولید یا توضیحات خطاب به NAVI دیده شد/);
});

test("NAVI itself must choose an explicit semantic font for each generated text layer", () => {
  assert.match(video, /خود NAVI است، نه یک الگوی ثابت یا انتخاب تصادفی/);
  assert.match(video, /برای هر لایه یک خانواده فونت مشخص و مناسب در فیلد font/);
  assert.match(video, /font=auto نگذار/);
  assert.match(video, /خودت خانواده فونت مشخص را انتخاب کن و مقدار font را صریحاً/);
  assert.match(video, /همه متن‌ها را بی‌دلیل یک‌فونتی نکن/);
});

test("NAVI video requires an explicit per-layer font rationale", () => {
  assert.match(video, /missingFontReasons/);
  assert.match(video, /برای هر لایه متنی fontReason کوتاه و مشخص بده/);
  assert.match(video, /fontReason:"خوانایی و تناسب با لحن این عبارت"/);
});

test("NAVI no-photo graphics use richer renderer primitives and intentional composition variety", () => {
  for (const primitive of ["wave", "polygon", "hexagon", "star"]) {
    assert.ok(video.includes(`case "${primitive}"`) || video.includes(`case "${primitive}":`), `Missing renderer for ${primitive}`);
  }
  assert.match(video, /graphicElements\.length<4\|\|graphicElements\.length>16/);
  assert.match(video, /حداقل سه نوع متفاوت عنصر در هر صحنه/);
  assert.match(video, /ترکیب و جایگاه عناصر بین صحنه‌های متوالی تکراری نباشد/);
  assert.match(video, /یک عنصر قهرمانِ بزرگ و معنادار/);
  assert.match(video, /مستطیل بزرگ و مات پشت متن/);
  assert.match(video, /graphicElements\.length<4/);
  assert.match(video, /if \(elements\.length >= 16\) break;/);
  assert.match(video, /graphicElements\.count<4/);
  assert.match(video, /اگر graphicElements\.count<4/);
});
test("no-photo video graphics are directed by NAVI's brief and per-scene rationale", () => {
  assert.match(video, /!scenes\.length&&\!\(typeof creativeBrief\.graphicDirection==="string"/);
  assert.match(video, /scene\?\.graphicReason/);
  assert.match(video, /graphicElements باید اجرای دقیق همین تصمیم باشند/);
  assert.match(video, /creativeBrief\.sceneGraphicReasons=plan\.scenes\.filter/);
  assert.match(video, /منطق گرافیک کلیپ بدون عکس/);
  assert.match(video, /تصمیم گرافیکی صحنه/);
  assert.match(video, /imageNames\.length \? \[\] : \[/);
  assert.match(video, /graphicElements\.length<4/);
});

test("no-photo video renderer uses only bundled PNG semantic illustrations", () => {
  const manifest = JSON.parse(readFileSync(new URL("../assets/navi-illustrations/fluent-emoji-3d/manifest.json", import.meta.url), "utf8"));
  const ids = ["mountain", "brain", "anatomical-heart", "running-shoe", "sun", "leaf", "seedling", "potted-plant"];
  for (const id of ids) {
    const asset = manifest.assets.find(item => item.id === id && item.format === "png");
    assert.ok(asset, `Missing PNG illustration manifest entry: ${id}`);
    assert.ok(existsSync(new URL("../" + asset.path, import.meta.url)), `Missing PNG illustration file: ${asset.path}`);
  }
  assert.match(video, /mountain:"mountain"/);
  assert.match(video, /brain:"brain"/);
  assert.match(video, /heart:"anatomical-heart"/);
  assert.match(video, /runner:"running-shoe"/);
  assert.match(video, /sun:"sun"/);
  assert.match(video, /leaf:"leaf"/);
});


test("NAVI repairs no-photo compositions with varied Canvas primitives and complete brief metadata", () => {
  assert.match(video, /const existingTypes = new Set\(elements\.map\(element => element\?\.type\)/);
  assert.match(video, /new Set\(scene\.graphicElements\.map\(element=>element\?\.type\)\.filter\(type=>supportedGraphicTypes\.has\(type\)\)\)\.size<3/);
  assert.match(video, /creativeBrief را کامل نگه دار و همه فیلدهای الزامی title و purpose و audience/);
  assert.match(video, /contentOutline باید آرایه‌ای با دست‌کم دو نکته واقعی/);
});


test("video brief metadata is normalized from scene content instead of rejecting usable plans", () => {
  assert.match(video, /const suppliedOutline=Array\.isArray\(creativeBrief\.contentOutline\)/);
  assert.match(video, /const derivedOutline=plan\.scenes\.flatMap/);
  assert.match(video, /در بریف اصلی مشخص نشده/);
  assert.match(video, /plan\.creativeBrief=creativeBrief/);
  assert.match(video, /اطلاعات محتوایی اصلی بریف از پاسخ و صحنه‌ها قابل بازیابی نبود/);
});
