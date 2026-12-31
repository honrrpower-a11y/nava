import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getNaviMessageLimit, shouldUseNaviStoryPlanContext, normalizeNaviStoryBrief, parseNaviGeminiResponse } from "../modules/navi.js";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const navi = readFileSync(new URL("../modules/navi.js", import.meta.url), "utf8");

test("Story Studio routes NAVI design responses to a visual renderer, not chat", () => {
  assert.match(app, /storyPlan\s*:\s*true/);
  assert.match(app, /const resolvedRequestPage = options\.storyPlan === true \? "storyPage" : requestPage/);
  assert.match(app, /if \(saveThisMessageToMemory && !storyPlan\)/);
  assert.match(app, /detail: \{ service: selectedService, reply: data\.storyPlan/);
  assert.match(app, /nava\.story\.plan\.v1/);
  assert.match(app, /renderNaviStoryPlan\(parseNaviStoryPlan/);
});

test("Story Studio never silently truncates generated Persian text layers", () => {
  assert.match(app, /const wrapLines=\(\)=>\{/);
  assert.match(app, /let lines=wrapLines\(\),availableHeight=Math\.max\(lineHeight,box\.h\)/);
  assert.match(app, /Never discard words because a generated text box was given an undersized maxLines value/);
  assert.match(app, /lines\.forEach\(\(lineText,i\)=>ctx\.fillText/);
  assert.doesNotMatch(app, /const visible=lines\.slice\(0,num\(item\.maxLines/);
});

test("Story Studio places a selected photo behind the scene when NAVI authored no image layer", () => {
  assert.match(app, /const hasImageElement=elements\.some\(item=>item\.type==="image"\)/);
  assert.match(app, /if\(fallbackPhoto&&!hasImageElement\)/);
  assert.match(app, /ctx\.drawImage\(fallbackPhoto,/);
  assert.match(app, /const veil=ctx\.createLinearGradient\(0,0,0,height\)/);
});

test("Story Studio applies the selected per-slide photo as the authoritative source for every image layer", () => {
  assert.match(app, /const imageFor=item=>\{if\(fallbackPhoto\)return fallbackPhoto/);
  assert.match(app, /slide\.imageIndex=selected;syncSlideImageElements\(slide,selected\)/);
  assert.match(app, /slide\.imageIndex=0;syncSlideImageElements\(slide,0\)/);
  assert.match(app, /selectedValue==="custom"/);
  assert.match(app, /بارگذاری یا جایگزینی عکس از گوشی/);
  assert.match(app, /حذف عکس این اسلاید/);
});

test("Story Studio renders vertical slides and exports PNG locally", () => {
  assert.match(app, /canvas\.width=Math\.round\(w\*scale\);canvas\.height=Math\.round\(h\*scale\)/);
  assert.match(app, /drawStorySlide\(exportCanvas,slide,index,plan\.slides\.length,1,storySlideImages/);
  assert.match(app, /exportCanvas\.toBlob/);
  assert.match(app, /nava-story-/);
  assert.match(html, /id="storyVisualSlides"/);
  assert.match(html, /app\.js\?v=[^"]+/);
  assert.match(css, /\.story-visual-canvas/);
});

test("NAVI can request optional user photos per slide and the renderer uses them in preview and PNG", () => {
  assert.match(app, /imageRequest/);
  assert.match(app, /imagePlacement/);
  assert.match(app, /story-image-upload/);
  assert.match(app, /storySlideImages/);
  assert.match(navi, /عکس اختیاری است؛ طرح باید بدون آن کامل بماند/);
  assert.match(css, /\.story-image-request/);
});

test("Story design requests are isolated from chat history and memory", () => {
  assert.match(app, /isolatedContext: isHomePage \|\| options\.videoPlan === true \|\| storyPlan \|\| options\.compositionNavi === true \|\| options\.seoReport === true \|\| options\.seoStrategy === true \|\| options\.seoAction === true/);
  assert.match(app, /saveThisMessageToMemory = options\.videoPlan === true \|\| storyPlan \|\| seoReport \|\| seoStrategy \|\| seoAction/);
  assert.match(app, /history: isHomePage \\|\\| options\\.videoPlan === true \\|\\| storyPlan \\|\\| seoReport \\|\\| seoStrategy \\|\\| seoAction \\? \\[\\]/);
});

test("backend recognizes Story Studio requests only on storyPage and allocates a plan budget", () => {
  assert.equal(shouldUseNaviStoryPlanContext({ storyPlan: true }, "storyPage"), true);
  assert.equal(shouldUseNaviStoryPlanContext({ storyPlan: true }, "homePage"), false);
  assert.equal(shouldUseNaviStoryPlanContext({ storyPlan: false }, "storyPage"), false);
  assert.equal(getNaviMessageLimit({ storyPlan: true }, "storyPage"), 24000);
  assert.equal(getNaviMessageLimit({ storyPlan: true }, "homePage"), 12000);
});

test("backend uses a dedicated structured visual brief and excludes prior chat history", () => {
  const backend = readFileSync(new URL("../modules/navi.js", import.meta.url), "utf8");
  assert.match(backend, /const isStoryPlanRequest = shouldUseNaviStoryPlanContext\(input, page\)/);
  assert.match(backend, /این درخواست یک کار طراحی گرافیکی است/);
  assert.match(backend, /if \(!isVideoPlanRequest && !isDirectVideoTimelineRequest && !isDirectVideoCoverageAuditRequest && !isStoryPlanRequest && !isSeoReportRequest && !isSeoStrategyRequest && !isSeoActionRequest && !isSeoContentQaRequest\)/);
  assert.match(backend, /storyPlan: isStoryPlanRequest/);
});

test("Story Studio analyzes selected photos locally and derives per-slide typography and palette", () => {
  assert.match(app, /function analyzeStoryPhoto\(photo\)/);
  assert.match(app, /getImageData\(0,0,48,48\)/);
  assert.match(app, /function resolveStorySlideDesign\(slide,photo,index\)/);
  assert.match(app, /design\.headlineFont/);
  assert.match(app, /design\.bodyFont/);
  assert.match(app, /needsPanel:false/);
  assert.match(app, /shadowColor=photo\&\&imagePlacement==="background"/);
  assert.doesNotMatch(app, /c\.fillStyle="#07101fe8";c\.fillRect\(design\.panelX/);
  assert.match(app, /const photoAnalysis=photo\?analyzeStoryPhoto\(photo\):null/);
});


test("Story Studio exposes photo-analysis results and uses the detected safe zone in layout", () => {
  assert.match(app, /brightnessLabel/);
  assert.match(app, /busyLabel/);
  assert.match(app, /تحلیل عکس انجام شد/);
  assert.match(app, /safeZone/);
  assert.match(app, /count\*\.12/);
  assert.match(app, /const textX=align==="left"\?115:align==="center"\?540:965/);
  assert.match(app, /فضای مناسب متن/);
});

test("Story Studio sends selected photos through NAVI vision and applies per-slide art direction", () => {
  assert.match(app, /storyPhotosInput/);
  assert.match(app, /NaviLocalImageAnalysis\?\.analyze/);
  assert.match(app, /storyPhotoVisionImages/);
  assert.match(app, /images: options\.videoPlan === true \? visionImages : undefined/);
  assert.match(app, /storyImages: storyPlan \? visionImages : undefined/);
  assert.match(app, /imageIndex/);
  assert.match(navi, /هر تصویر را جداگانه از محتوای واقعی آن تحلیل کن/);
  assert.match(navi, /imageIndex=0 یعنی آن اسلاید عمداً بدون عکس باشد/);
  assert.match(navi, /تکرار عکس را نه اجباری کن و نه ممنوع/);
  assert.match(app, /می‌توانی یک عکس را برای چند اسلاید انتخاب کنی/);
  assert.match(app, /noneOption\.textContent="بدون عکس"/);
  assert.match(app, /imageSelect\.addEventListener\("change"/);
  assert.match(navi, /تکرار عکس را نه اجباری کن و نه ممنوع/);
  assert.match(navi, /typeTreatment/);
  assert.match(navi, /headlineColor/);
});

test("Story Studio uses art-directed slide layouts with varied editorial compositions", () => {
  assert.match(app, /const layouts=\["cover","editorial","split","quote","details","closing"\]/);
  assert.match(app, /layout==="cover"/);
  assert.match(app, /layout==="split"/);
  assert.match(app, /layout==="quote"/);
  assert.match(app, /layout==="details"/);
  assert.match(app, /layout==="closing"/);
  assert.match(navi, /layout/);
  assert.match(navi, /layout را بی\u200cدلیل تکرار نکن/);
  assert.match(app, /storyPlan به‌صورت خودِ شیء JSON طرح/);
  assert.doesNotMatch(app, /فقط JSON معتبر و بدون Markdown با schema زیر برگردان/);
});


test("Story Studio enforces phone-readable type sizes and WCAG contrast for generated colors", () => {
  assert.match(app, /function storyContrastRatio\(first,second\)/);
  assert.match(app, /function storyReadableColor\(candidate,fallback,surface,minimum=4\.5\)/);
  assert.match(app, /const zoneBrightness=ranked\[0\]\?\.lum\?\?brightness/);
  assert.match(app, /const photoInk=zoneBrightness>\.46\?"#17202b":"#ffffff"/);
  assert.match(app, /const textColor=design\.headlineColor,bodyColor=design\.bodyColor/);
  assert.match(app, /const bodySize=busy>\.55\?62:68/);
  assert.match(app, /slide\.typeTreatment==="oversized"\?/);
  assert.match(html, /style\.css\?v=[^" ]+/);
});


test("Story Studio applies art-direction typography profiles and Persian-safe role hierarchy", () => {
  assert.match(app, /const serifDisplay=slide\.typeTreatment==="serif"\|\|artDirection==="editorial"\|\|artDirection==="luxury"\|\|layout==="quote"/);
  assert.match(app, /const bodyFamily="Vazirmatn,sans-serif"/);
  assert.match(app, /const displayWeight=artDirection==="bold"\|\|artDirection==="poster"\|\|artDirection==="tech"\?900/);
  assert.match(app, /headlineLineHeight=serifDisplay\?142:132/);
  assert.match(app, /bodyLineHeight=bodySize>=68\?96:90/);
  assert.match(app, /design\.headlineLineHeight/);
  assert.match(app, /design\.bodyLineHeight/);
  assert.match(app, /design\.matchupFont/);
  assert.match(navi, /فونت نستعلیق یا خوشنویسی را برای متن اطلاعاتی و بدنه انتخاب نکن/);
  assert.match(navi, /در یک مجموعه، خانواده فونت‌ها هماهنگ بماند/);
  assert.match(html, /Vazirmatn:wght@400;600;700;800;900/);
});

test("Story Studio protects selected typography colors against low contrast and photo highlights", () => {
  assert.match(app, /const contrastSurface=photoBackground\?/);
  assert.match(app, /rgba\(3,8,18,\.28\)/);
  assert.match(app, /rgba\(3,8,18,\.68\)/);
  assert.match(app, /storyReadableColorAcross\(slide\.headlineColor,preferredInk,contrastSurfaces,4\.5\)/);
  assert.match(navi, /headlineColor و bodyColor باید با سطح پس\u200cزمینه/);
  assert.match(navi, /accent حداقل 3:1/);
});

test("Story Studio has no forced NAVA/page footer and only renders an explicit optional brand signature", () => {
  assert.doesNotMatch(app, /fillText\("NAVA  \/  "/);
  assert.match(app, /typeof slide\.brandSignature==="string"/);
  assert.match(app, /if\(brandSignature\)/);
  assert.match(navi, /brandSignature/);
  assert.match(navi, /هرگز NAVA یا شماره اسلاید را خودکار اضافه نکن/);
});


test("Story Studio enforces a larger minimum type scale for mobile and NAVI avoids compact typography", () => {
  assert.match(app, /headlineBase=\{cover:128,editorial:112,split:108,quote:122,details:104,closing:120\}/);
  assert.match(app, /kickerFont="900 54px /);
  assert.match(app, /const bodySize=busy>\.55\?62:68/);
  assert.match(app, /ctaFont="900 66px /);
  assert.match(app, /Math\.max\(100,headlineBase-/);
  assert.match(navi, /قانون سخت خوانایی موبایل/);
  assert.doesNotMatch(navi, /typeTreatment[^\n]{0,80}compact/);
});


test("Story Studio validates text and accent contrast against every no-photo gradient stop", () => {
  assert.match(app, /function storyReadableColorAcross\(candidate,fallback,surfaces,minimum=4\.5\)/);
  assert.match(app, /surfaces\.every\(surface=>storyContrastRatio\(candidate,surface\)>=minimum\)/);
  assert.match(app, /const contrastSurfaces=photoBackground\?\[contrastSurface\]:paletteStops/);
  assert.match(app, /storyReadableColorAcross\(slide\.headlineColor,preferredInk,contrastSurfaces,4\.5\)/);
  assert.match(app, /storyReadableColorAcross\(slide\.bodyColor,preferredBody,contrastSurfaces,4\.5\)/);
  assert.match(app, /gradient\(palette\[0\],palette\[1\],palette\[2\]\)/);
  assert.doesNotMatch(app, /addColorStop\(\.58,"#172337"\)/);
});


test("Story Studio executes NAVI composition decisions as real layout geometry", () => {
  assert.match(app, /function resolveStoryComposition\(slide,layout,hasPhoto\)/);
  assert.match(app, /textZone:zone,vertical,horizontal,align,verticalOffset,imageTreatment/);
  assert.match(app, /const textBoxes=\[\]/);
  assert.match(app, /reserveTextBox/);
  assert.match(app, /comp\.imageTreatment==="portrait"/);
  assert.match(app, /comp\.imageTreatment==="landscape"/);
  assert.match(app, /comp\.imageTreatment==="offset"/);
  assert.match(app, /design\.composition\.graphicMotif/);
  assert.match(navi, /فیلد composition را واقعاً تصمیم‌گیری کن/);
  assert.match(navi, /imageTreatment.*visualBalance.*negativeSpace.*graphicMotif/);
});


test("Story Studio measures and separates text blocks to prevent collisions", () => {
  assert.match(app, /const textBoxes=\[\]/);
  assert.match(app, /function reserveTextBox|const reserveTextBox=/);
  assert.match(app, /while\(overlaps\(candidate\)/);
  assert.match(app, /y=reserveTextBox\(x,y,width,height,align\)/);
  assert.match(app, /const blockHeight=Math\.max\(lineHeight,visible\.length\*lineHeight\)/);
  assert.match(app, /kickerFont="900 54px "\+family/);
  assert.match(app, /bodyFont=bodyWeight\+" "\+bodySize\+"px "\+bodyFamily/);
});


test("Story Studio prevents large opaque color panels from covering user photos", () => {
  assert.match(app, /const slideHasPhoto=Boolean\(fallbackPhoto\|\|Number\(slide\.imageIndex\)>0/);
  assert.match(app, /rectangularShape=!\["circle","line","diamond","arc"\]\.includes\(shape\);const largePhotoPanel=slideHasPhoto&&rectangularShape&&box\.w\*box\.h>width\*height\*0\.045/);
  assert.match(app, /intentionalSoftOverlay=item\.role==="intentional-overlay"&&opacity<=0\.22/);
  assert.match(app, /validColor\(item\.fill\|\|"#d9e2ec"\)/);
  assert.match(app, /از مستطیل‌های بزرگ توپر، کارت و پنل رنگی به‌عنوان تزئین پیش‌فرض استفاده نکن/);
  assert.match(navi, /intentional-overlay/);
});

test("NAVI preserves the complete message hierarchy from the brief in visible slide text", () => {
  assert.match(navi, /قانون پوشش محتوا/);
  assert.match(navi, /تیتر، توضیح مکمل، پیام اصلی و دعوت به اقدام/);
  assert.match(navi, /هر جمله را می\u200cتوانی برای خوانایی ویرایش کنی، اما معنا و اطلاعاتش باید حفظ شود/);
  assert.match(navi, /پاسخ reply جایگزین متن روی تصویر نیست/);
  assert.match(navi, /به یک کلمه کلیدی تقلیل نده/);
});

test("Story Studio drops empty optional text layers but rejects slides without real text", () => {
  assert.match(app, /slide\.elements=slide\.elements\.filter\(element=>!\(element&&element\.type==="text"&&!String\(element\.text\|\|""\)\.trim\(\)\)\)/);
  assert.match(app, /slide\.elements\.some\(element=>element&&element\.type==="text"&&String\(element\.text\|\|""\)\.trim\(\)\)/);
  assert.match(navi, /هرگز text خالی، فاصله، placeholder یا لایه متنی رزروشده تولید نکن/);
});

test("Story Studio executes NAVI-authored freeform scene graphs instead of choosing fixed templates", () => {
  assert.match(app, /function drawNaviArtDirectedStorySlide\(canvas,slide,renderScale=0\.5,fallbackPhoto=null\)/);
  assert.match(app, /if\(Array\.isArray\(slide\.elements\)&&slide\.elements\.length\)return drawNaviArtDirectedStorySlide/);
  assert.match(app, /plan\.slides\.forEach\(\(slide,index\)=>\{if\(!Array\.isArray\(slide\.elements\)/);
  assert.match(app, /item\.type==="shape"/);
  assert.match(app, /item\.type==="image"/);
  assert.match(app, /item\.type==="text"/);
  assert.match(navi, /کلید elements اجباری است/);
});


test("Story Studio preserves the complete content-studio output as an authoritative structured brief", () => {
  const sourceReply = "اسلاید ۱\\nتیتر: صدای خش‌خش برگ‌ها\\nتوضیح: لحظاتی دنج برای لذت بردن از نقاشی شگفت‌انگیز طبیعت\\nاسلاید ۲\\nدعوت: عکس یا فیلم پاییزی‌ات را برای ما بفرست.";
  const normalized = normalizeNaviStoryBrief({
    source: "content-studio", sourceReply, packageText: "بسته کامل",
    format: "پست اسلایدی", topic: "پاییز", callToAction: "عکس یا فیلمت را بفرست"
  });
  assert.equal(normalized.sourceReply, sourceReply);
  assert.equal(normalized.format, "پست اسلایدی");
  assert.equal(normalizeNaviStoryBrief({ source: "other", sourceReply }), null);
  assert.ok(app.includes("window.navaPendingStoryBrief = {"));
  assert.ok(app.includes("storyBrief: storyPlan && options.storyBrief"));
  assert.ok(app.includes("storyBrief,images:storyPhotoVisionImages"));
  assert.ok(navi.includes("normalizeNaviStoryBrief(input.storyBrief)"));
  assert.match(navi, /منبع ساختاریافته و اصلی/);
  assert.match(navi, /یادداشت کوتاه فعلی کاربر فقط توضیح تکمیلی است/);
});

test("Story Studio accepts a direct structured plan object in the outer NAVI response", () => {
  const plan = { version: "nava.story.plan.v1", slides: [{ elements: [{ type: "text", x: 10, y: 10, w: 80, h: 20, text: "سلام" }] }] };
  const raw = JSON.stringify({ reply: "طرح بصری آماده شد.", storyPlan: plan, officeAction: null, navigation: null, memoryProposals: [] });
  const parsed = parseNaviGeminiResponse(raw, { storyPlan: true });
  assert.equal(parsed.reply, "طرح بصری آماده شد.");
  assert.deepEqual(parsed.storyPlan, plan);
  assert.equal(parseNaviGeminiResponse(raw).storyPlan, null);
});

test("Story Studio browser consumes a plan object without parsing a nested JSON string", () => {
  assert.match(app, /reply: data\.storyPlan && typeof data\.storyPlan === "object" \? data\.storyPlan : reply/);
  assert.match(app, /let plan = raw && typeof raw === "object"/);
  assert.match(navi, /JSON تو‌در‌تو داخل reply ممنوع است/);
});
