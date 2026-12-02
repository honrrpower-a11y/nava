import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const studio = readFileSync(new URL("../seo-studio.js", import.meta.url), "utf8");
const brandStudios = readFileSync(new URL("../brand-content-studios.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../seo-studio.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const backend = readFileSync(new URL("../modules/navi.js", import.meta.url), "utf8");

test("SEO audit accepts a bare domain before native form validation", () => {
  const input = html.match(/<input[^>]*id="seoAuditUrl"[^>]*>/)?.[0] || "";
  assert.match(input, /type="text"/);
  assert.match(input, /inputmode="url"/);
  assert.doesNotMatch(input, /type="url"/);

  const normalizeAt = studio.indexOf('if (!value.includes("://")) value = "https://" + value;');
  const validateAt = studio.indexOf("if (!form.reportValidity())");
  assert.notEqual(normalizeAt, -1, "URL normalization must exist");
  assert.notEqual(validateAt, -1, "form validity check must exist");
  assert.ok(normalizeAt < validateAt, "normalization must happen before form validity check");
});

test("SEO audit keeps explicit HTTP and HTTPS URL validation", () => {
  assert.match(studio, /new URL\(value\)/);
  assert.match(studio, /\["http:", "https:"\]\.includes\(parsedUrl\.protocol\)/);
});

test("SEO audit does not launch the generic NAVI composer when the session is missing", () => {
  const authBranch = studio.indexOf('if (!token) {', studio.indexOf('const token = config?.getToken?.();'));
  const nextBranch = studio.indexOf('auditBusy = true;', authBranch);
  assert.notEqual(authBranch, -1, "SEO authentication guard must exist");
  assert.notEqual(nextBranch, -1, "authenticated audit path must remain available");
  const guard = studio.slice(authBranch, nextBranch);
  assert.match(guard, /برای شروع تحلیل فنی، ابتدا از دکمه/);
  assert.doesNotMatch(guard, /openNaviAssistant/);
  assert.match(guard, /return;/);
});

test("SEO audit and NAVI brief use separate forms and output", () => {
  const auditStart = html.indexOf('<form id="seoAuditForm"');
  const auditEnd = html.indexOf("</form>", auditStart);
  const auditForm = auditStart >= 0 && auditEnd >= 0 ? html.slice(auditStart, auditEnd + 7) : "";
  assert.ok(auditForm, "SEO audit form must exist");
  assert.ok(auditForm.includes('id="seoAuditUrl"'));
  assert.ok(!auditForm.includes('id="studioBrief-seo"'));
  assert.ok(!auditForm.includes("<textarea"));
  assert.ok(studio.includes('fetch(config.apiBase + "/seo-audit"'));

  const briefStart = html.indexOf('<form class="studio-brief-card" id="seoNaviBriefForm"');
  const briefEnd = html.indexOf("</form>", briefStart);
  const briefForm = briefStart >= 0 && briefEnd >= 0 ? html.slice(briefStart, briefEnd + 7) : "";
  assert.ok(briefForm, "SEO NAVI brief form must exist");
  assert.ok(briefForm.includes('id="seoStrategySite"'));
  assert.ok(briefForm.includes('id="seoStrategySite" class="studio-control" type="text" inputmode="url" autocomplete="url" maxlength="500" placeholder="https://example.com" required'));
  for (const id of ["studioTask-seo", "studioAudience-seo", "studioBrief-seo", "seoStrategyBusiness", "seoStrategyEvidence", "seoStrategyPages"]) {
    assert.ok(briefForm.includes('id="' + id + '"'), id + " must be available in owner-controlled mode");
  }
  assert.match(briefForm, /id="seoManualFields" hidden/);
  assert.match(briefForm, /id="seoModeSmart"[^>]*aria-pressed="true"/);
  assert.match(briefForm, /id="seoModeManual"[^>]*aria-pressed="false"/);
  assert.match(briefForm, /کنترل توسط من/);
  assert.ok(briefForm.includes("کشف سایت و تدوین استراتژی با NAVI"));
  assert.ok(html.includes('id="seoNaviOutputCard" data-studio-output-card'));
  assert.ok(brandStudios.includes('page.querySelector("[data-studio-output-card]")'));
});


test("SEO audit form bypasses the generic brief submit handler", () => {
  const guard = brandStudios.indexOf("if (!config.ids.every(id => {");
  const prevent = brandStudios.indexOf("event.preventDefault();", guard);
  assert.notEqual(guard, -1, "generic handler must verify that configured brief fields belong to the submitted form");
  assert.notEqual(prevent, -1, "valid studio brief forms must still be intercepted");
  assert.ok(guard < prevent, "form ownership guard must run before preventing the submit event");
  assert.match(brandStudios.slice(guard, prevent), /form\.contains\(field\)/);
  const seoStart = html.indexOf('<form id="seoAuditForm"');
  const seoEnd = html.indexOf("</form>", seoStart);
  const seoForm = seoStart >= 0 && seoEnd >= 0 ? html.slice(seoStart, seoEnd + 7) : "";
  assert.ok(seoForm, "SEO audit form must remain present for seo-studio.js");
  assert.doesNotMatch(seoForm, /id="studioBrief-seo"/);
});


test("SEO strategy uses its own NAVI mode, server prompt, and isolated request path", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const backend = readFileSync(new URL("../modules/navi.js", import.meta.url), "utf8");
  assert.match(studio, /const requestBridge = window\.navaSeoNaviRequest/);
  assert.match(studio, /typeof requestBridge !== "function"/);
  assert.match(studio, /seoStrategyRequestPending = true/);
  assert.match(studio, /درخواست NAVI پایان یافت، اما پاسخ به کادر استراتژی تحویل نشد/);
  assert.match(studio, /if \(seoStrategyRequestPending \|\| \["strategy", "strategy-repair"\]/);
  assert.match(studio, /const isManualMode = strategyForm\.dataset\.mode === "manual"/);
  assert.match(studio, /requestedOperation: isManualMode \? selectedTask : "autonomous-strategy"/);
  assert.match(studio, /"گزارش کشف خودکار سایت \(شواهد واقعی Worker\):"/);
  assert.match(app, /seoStrategy \? \(options\.seoStrategyMode === "user-controlled"/);
  assert.match(app, /وظیفه قطعی تو تدوین مستقل استراتژی اختصاصی سئوی کل سایت است/);
  assert.match(app, /seoStrategy: strategy === true \|\| seoStrategy === true/);
  assert.match(app, /seoStrategyMode: seoStrategyMode === "user-controlled" \? "user-controlled" : "autonomous"/);
  assert.match(app, /کادر «دستور و توضیحات من» عمداً خارج از این مسیر است/);
  assert.match(app, /seoReport: strategy !== true && seoStrategy !== true && seoAction !== true && seoContentQa !== true,[\s\S]{0,160}seoStrategy: strategy === true \|\| seoStrategy === true,[\s\S]{0,80}seoAction: seoAction === true/);
  assert.match(app, /seoStrategy: options\.seoStrategy === true/);
  assert.match(app, /else if \(seoReport \|\| seoStrategy \|\| seoAction \|\| seoContentQa\)/);
  assert.match(backend, /const isSeoStrategyRequest = input\.seoStrategy === true/);
  assert.match(backend, /حالت اجرا: " \+ \(input\.seoStrategyMode === "user-controlled"/);
  assert.match(backend, /درخواست حاضر تدوین استراتژی است/);
  assert.match(backend, /MANDATORY SEO STRATEGY OUTPUT CONTRACT/);
  assert.match(backend, /at least 4 distinct keyword clusters/);
  assert.match(backend, /at least 8 concrete actions/);
  assert.match(backend, /!isSeoReportRequest && !isSeoStrategyRequest/);
  assert.match(backend, /if \(\(input\?\.seoReport === true \|\| input\?\.seoStrategy === true \|\| input\?\.seoAction === true \|\| input\?\.seoContentQa === true\) && page === "seoPage"\) return NAVI_MAX_SEO_REPORT_MESSAGE/);
  assert.match(backend, /const seoStrategyOutputContract =\s*String\(pageContext \|\| ""\)\.includes/);
  assert.match(html, /app\.js\?v=[^"\s]+/, "the app script must remain cache-busted without pinning a stale version");
  assert.match(html, /seo-studio\.js\?v=seo-roadmap-quality-20261202-1/);
  assert.match(html, /id="seoStrategyCopy"/);
  assert.match(studio, /navigator\.clipboard\?\.writeText/);
});


test("SEO strategy contract forbids unsupported growth forecasts and indexation claims", () => {
  assert.match(backend, /40% growth in 90 days/);
  assert.match(backend, /Never label crawler-discovered URLs as indexed by Google/);
});
test("SEO strategy discovers sitemap pages automatically instead of requiring a manual URL list", () => {
  assert.match(studio, /config\.apiBase \+ "\/seo-discover"/);
  assert.match(studio, /robots\.txt و sitemap/);
  assert.match(studio, /auditedCount/);
  assert.match(studio, /محتوای واقعی سایت/);
  assert.match(html, /هوشمند با NAVI/);  assert.match(html, /seo-studio\.js\?v=seo-roadmap-quality-20261202-1/);
});



test("SEO strategy passes SPA application-view evidence to NAVI without treating views as URLs", () => {
  assert.match(studio, /applicationViews/);
  assert.match(studio, /URL مستقل و قابل ایندکس: خیر/);
  assert.match(studio, /شکاف میان نماهای داخلی و صفحات عمومی قابل‌خزش/);
  assert.match(studio, /contentExcerpt \|\| "قابل استخراج نبود"\)\.slice\(0, 160\)/);
});

test("SEO strategy UI offers autonomous and owner-controlled modes", () => {
  const start = html.indexOf('<form class="studio-brief-card" id="seoNaviBriefForm">');
  const end = html.indexOf("</form>", start);
  const form = html.slice(start, end);
  assert.match(form, /id="seoStrategySite"[^>]*required/);
  assert.match(form, /هوشمند با NAVI/);
  assert.match(form, /کشف سایت و تدوین استراتژی با NAVI/);
  assert.match(form, /id="seoManualFields" hidden/);
  assert.match(form, /seoStrategyBusiness|studioAudience-seo|seoStrategyEvidence|studioBrief-seo|seoStrategyPages/);
  assert.match(form, /درخواست و اولویت‌های تو مبنای کار است/);
  assert.match(html, /seo-studio\.js\?v=seo-roadmap-quality-20261202-1/);
});

test("SEO strategy report provides visual evidence, Word, and PDF export in both modes", () => {
  assert.match(html, /id="seoManualExportActions" hidden/);
  assert.match(studio, /exportActions\.hidden = !hasReply/);
  assert.doesNotMatch(studio, /exportActions\.hidden = !\(hasReply && window\.NAVA_SEO_LAST_MODE/);
  assert.match(studio, /window\.NAVA_SEO_LAST_MODE === "user-controlled" \? "کنترل توسط من" : "هوشمند با NAVI"/);
  assert.match(html, /id="seoManualWordExport"/);
  assert.match(html, /id="seoManualPdfExport"/);
  assert.match(studio, /function buildSeoReportHtml\(\)/);
  assert.match(studio, /NAVA-SEO-Report\.doc/);
  assert.match(studio, /function printSeoPdfReport\(\)[\s\S]*?showSeoPrintFallback\(html\)/);
  assert.match(studio, /window\.NAVA_SEO_LAST_CRAWL/);
  assert.match(studio, /chartRows\.map/);
  assert.match(studio, /کپی متن کامل/);
  assert.match(html, /id="seoRoadmapVisual"/);
  assert.match(studio, /function renderStrategyVisuals\(reply\)/);
  assert.match(studio, /seoRoadmapPhaseSummary/);
});


test("SEO crawler performs bounded site-wide diagnostics and link-graph analysis", () => {
  const engine = readFileSync(new URL("../modules/seo.js", import.meta.url), "utf8");
  assert.match(engine, /const MAX_AUDIT_PAGES = 40/);
  assert.match(engine, /const MAX_DISCOVERED_URLS = 1000/);
  assert.match(engine, /const MAX_SITEMAP_FILES = 8/);
  assert.match(engine, /const auditLimit = Number\.isFinite\(requestedLimit\)/);
  assert.match(engine, /duplicateTitles/);
  assert.match(engine, /duplicateDescriptions/);
  assert.match(engine, /internalLinkGraph/);
  assert.match(engine, /orphanCandidates/);
  assert.match(engine, /indexabilitySummary/);
  assert.match(engine, /x-robots-tag/);
});

test("SEO strategy does not validate an empty placeholder as a missing roadmap", () => {
  const start = studio.indexOf("function renderStrategyVisuals(reply)");
  const end = studio.indexOf("function buildSeoStrategyPackage()", start);
  const renderer = studio.slice(start, end);
  assert.match(renderer, /const source = String\(reply \|\| ""\)\.trim\(\);/);
  assert.match(renderer, /if \(!source\) \{[\s\S]*?در انتظار دریافت پاسخ استراتژی از NAVI/);
  assert.match(renderer, /if \(!source\) \{[\s\S]*?return;[\s\S]*?const structuredActions = parseSeoRoadmapJson\(source\);/);
});


test("SEO strategy failures cannot remain silently pending when the NAVI bridge is unavailable or the session changes", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(studio, /if \(window\.NAVA_SEO_REQUEST_MODE === "strategy" \|\| seoStrategyRequestPending\)/);
  assert.match(studio, /seoStrategyRequestPending = false/);
  assert.match(app, /نشست NAVI هنگام دریافت پاسخ تغییر کرد/);
  assert.match(app, /window\.dispatchEvent\(new CustomEvent\("nava:seo-error"/);
});

test("SEO roadmap actions can be prepared with NAVI and tracked by the user", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const backend = readFileSync(new URL("../modules/navi.js", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../seo-studio.css", import.meta.url), "utf8");
  assert.match(html, /id="seoSiteFindings"/);
  assert.match(html, /id="seoActionWorkspace"/);
  assert.match(html, /id="seoActionReply"/);
  assert.match(studio, /function runSeoAction\(action\)/);
  assert.match(studio, /seoAction: true/);
  assert.match(studio, /writeSeoActionStatus\(activeSeoActionId, "prepared"\)/);
  assert.match(studio, /data-seo-action-status/);
  assert.match(studio, /in_progress: "در حال اجرا"/);
  assert.match(studio, /function downloadSeoActionPlanCsv\(\)/);
  assert.match(studio, /NAVA-SEO-Action-Plan\.csv/);
  assert.match(app, /seoAction: options\.seoAction === true/);
  assert.match(app, /seoAction = false/);
  assert.match(backend, /const isSeoActionRequest = input\.seoAction === true && page === "seoPage"/);
  assert.match(backend, /درخواست حاضر اجرای عملی یک اقدام مشخص از نقشه راه سئو است/);
  assert.match(backend, /NAVI در این درخواست به سایت مشتری دسترسی نوشتن یا انتشار ندارد/);
  assert.match(styles, /seo-roadmap-action-buttons/);
  assert.match(styles, /seo-action-workspace/);
});


test("SEO roadmap content actions hand off a page-specific brief to the existing content studio", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(studio, /function isSeoContentAction\(action\)/);
  assert.match(studio, /function createSeoContentFromAction\(action\)/);
  assert.match(studio, /data-seo-content-action/);
  assert.match(studio, /window\.showPage\("contentPage"\)/);
  assert.match(studio, /setChoice\("contentFormat", "تشخیص هوشمند NAVI"\)/);
  assert.match(studio, /form\.requestSubmit\(\)/);
  assert.match(studio, /NAVA_SEO_CONTENT_HANDOFF/);
  assert.match(studio, /URL هدف:/);
  assert.match(html, /id="contentStudioForm"/);
  assert.match(html, /id="contentTopic"/);
  assert.match(html, /id="contentKeyPoints"/);
  assert.match(app, /CONTENT STUDIO — SUBMIT A REAL, PLATFORM-AWARE CREATION REQUEST/);
});

test("SEO Search Console CSV import is parsed, displayed, and included in reports", () => {
  assert.ok(studio.includes("function parseSeoCsv(text)"));
  assert.ok(studio.includes("function formatSeoSearchConsoleEvidence(data)"));
  assert.ok(studio.includes("function renderSearchConsolePreview(data)"));
  assert.ok(studio.includes("formatSeoSearchConsoleEvidence(seoSearchConsoleImport)"));
  assert.ok(studio.includes("renderSearchConsolePreview(parsed)"));
  assert.match(studio, /seoSearchConsoleImport = parsed/);
  assert.match(studio, /gscReport/);
  assert.match(html, /id="seoSearchConsoleCsv"/);
  assert.match(html, /id="seoSearchConsolePreview"/);
  assert.match(html, /گزارش عملکرد را باز کن/);
  assert.match(html, /انتخاب فایل CSV از گوشی یا رایانه/);
  assert.match(styles, /seo-gsc-import/);
  assert.match(styles, /seo-gsc-preview/);
});


test("Search Console import provides a beginner-friendly Persian walkthrough and direct console link", () => {
  assert.match(html, /id="seoSearchConsoleGuideToggle"/);
  assert.match(html, /id="seoSearchConsoleGuide" hidden/);
  assert.match(html, /https:\/\/search\.google\.com\/search-console/);
  for (const label of ["Add property", "Performance", "Search results", "Queries", "Pages", "Export", "Downloads"]) {
    assert.ok(html.includes(label), "guide must explain " + label);
  }
  assert.match(studio, /seoSearchConsoleGuideToggle/);
  assert.match(studio, /aria-expanded/);
  assert.match(styles, /seo-gsc-steps/);
  assert.match(styles, /seo-gsc-guide\[hidden\]/);
});

test("Search Console CSV parser handles export title rows, quoted commas, and metrics", () => {
  const start = studio.indexOf("function parseSeoCsv(text) {");
  const end = studio.indexOf("function renderSearchConsolePreview", start);
  assert.ok(start >= 0 && end > start, "CSV parser function must be extractable for unit tests");
  const parser = vm.runInNewContext("(" + studio.slice(start, end).trim() + ")");
  const csv = [
    "Top queries",
    '"Query","Clicks","Impressions","CTR","Position"',
    '"best, seo","12","1200","1%","5.5"',
    '"nava","50","500","10%","1.2"'
  ].join("\n");  const result = parser(csv);
  assert.equal(result.kind, "queries");
  assert.equal(result.rowCount, 2);
  assert.equal(result.clicks, 62);
  assert.equal(result.impressions, 1700);
  assert.equal(result.records[0].term, "best, seo");
  assert.equal(result.opportunities[0].term, "best, seo");
  assert.ok(result.avgPosition > 1 && result.avgPosition < 6);
});

test("Search Console CSV parser detects semicolon-delimited Pages exports", () => {
  const start = studio.indexOf("function parseSeoCsv(text) {");
  const end = studio.indexOf("function renderSearchConsolePreview", start);
  const parser = vm.runInNewContext("(" + studio.slice(start, end).trim() + ")");
  const csv = [
    "Top pages",
    "Page;Clicks;Impressions;CTR;Position",
    "https://example.com/a;8;400;2%;7.2",
    "https://example.com/b;20;100;20%;1.1"
  ].join("\n");
  const result = parser(csv);
  assert.equal(result.kind, "pages");
  assert.equal(result.clicks, 28);
  assert.equal(result.impressions, 500);
  assert.equal(result.records.length, 2);
});


test("SEO strategy requires evidence-based competitor intelligence without fabricated live SERP claims", () => {
  const backend = readFileSync(new URL("../modules/navi.js", import.meta.url), "utf8");
  assert.match(backend, /تحلیل رقبا و شکاف بازار/);
  assert.match(backend, /competitor entries C-01 and C-02/);
  assert.match(backend, /Competitor evidence rules/);
  assert.match(backend, /do not present hypotheses as completed live research/);
  assert.match(backend, /تحلیل رقبا با حداقل دو ورودی C-01 و C-02/);
});

test("SEO content handoff offers evidence-bound quality review and NAVI revision", () => {
  assert.match(studio, /function installSeoContentQualityReview\(\)/);
  assert.match(studio, /nava:content-reply/);
  assert.match(studio, /nava:seo-content-qa-reply/);
  assert.match(studio, /NAVA_SEO_LAST_CRAWL/);
  assert.match(studio, /صفحه هدف در داده crawl فعلی پیدا نشد/);
  assert.match(studio, /اصلاح پیش‌نویس با NAVI/);
  assert.match(app, /nava:content-reply/);
  assert.match(app, /seoContentQa: options\.seoContentQa === true/);
  assert.match(app, /nava:seo-content-qa-reply/);
  assert.match(backend, /const isSeoContentQaRequest = input\.seoContentQa === true/);
  assert.match(backend, /کنترل کیفیت یا اصلاح پیش‌نویس محتوای تولیدشده/);
  assert.match(backend, /حجم جست‌وجو، رتبه، ترافیک، CTR، بک‌لینک/);
  assert.match(html, /seo-studio\.js\?v=seo-roadmap-quality-20261202-1/);
  assert.match(styles, /seo-content-quality-review/);
});


test("NAVA homepage exposes clear search and social metadata with truthful structured data", () => {
  assert.ok(html.includes("<title>NAVA | پلتفرم هوشمند خلاقیت و رشد کسب‌وکار</title>"));
  assert.ok(html.includes('<meta name="robots" content="index, follow, max-image-preview:large">'));
  assert.ok(html.includes('<meta property="og:type" content="website">'));
  assert.ok(html.includes('<meta property="og:locale" content="fa_IR">'));
  assert.ok(html.includes('<meta name="twitter:card" content="summary">'));
  assert.ok(html.includes('"@type": "SoftwareApplication"'));
  assert.ok(html.includes('"applicationCategory": "BusinessApplication"'));
  assert.ok(!html.includes('"aggregateRating"'));
  assert.ok(!html.includes('"offers"'));
});

test("SEO roadmap enforces eight actions, valid priorities and statuses, and two actions per 30-day phase", () => {
  const start = studio.indexOf("function validateSeoRoadmapActions(actions) {");
  const end = studio.indexOf("function renderStrategyVisuals", start);
  assert.ok(start >= 0 && end > start, "roadmap validator must be extractable");
  const validator = studio.slice(start, end).trim();
  const validate = vm.runInNewContext("(" + validator + ")", { safeArray: value => Array.isArray(value) ? value : [] });
  const periods = ["روزهای ۱ تا ۳۰", "روزهای ۱ تا ۳۰", "روزهای ۱ تا ۳۰", "روزهای ۳۱ تا ۶۰", "روزهای ۳۱ تا ۶۰", "روزهای ۳۱ تا ۶۰", "روزهای ۶۱ تا ۹۰", "روزهای ۶۱ تا ۹۰"];
  const fields = { target: "/page", owner: "متخصص سئو", prerequisite: "دسترسی", deliverable: "نسخه اصلاح‌شده", acceptance: "تأیید", kpi: "کلیک", priority: "P1", status: "نیازمند اقدام مالک/توسعه‌دهنده" };
  const complete = periods.map((period, index) => ({ ...fields, period, id: "A-" + String(index + 1).padStart(2, "0") }));
  assert.deepEqual(JSON.parse(JSON.stringify(validate(complete))), {
    missingIds: [], incompleteIds: [], invalidPriorityIds: [], invalidStatusIds: [],
    invalidPeriodIds: [], phaseCounts: [3, 3, 2], underfilledPhases: [], valid: true
  });
  const missing = validate(complete.slice(0, 7));
  assert.deepEqual(JSON.parse(JSON.stringify(missing.missingIds)), ["A-08"]);
  assert.deepEqual(JSON.parse(JSON.stringify(missing.underfilledPhases)), ["روزهای ۶۱ تا ۹۰"]);
  assert.equal(missing.valid, false);
  const incomplete = validate(complete.map((item, index) => index === 2 ? { ...item, kpi: "" } : item));
  assert.deepEqual(JSON.parse(JSON.stringify(incomplete.incompleteIds)), ["A-03"]);
  assert.equal(incomplete.valid, false);
  const invalid = validate(complete.map((item, index) => index === 0 ? { ...item, priority: "زیاد", status: "در انتظار اجرا" } : item));
  assert.deepEqual(JSON.parse(JSON.stringify(invalid.invalidPriorityIds)), ["A-01"]);
  assert.deepEqual(JSON.parse(JSON.stringify(invalid.invalidStatusIds)), ["A-01"]);
  assert.equal(invalid.valid, false);
  assert.match(studio, /نقشه راه هنوز استاندارد اجرایی لازم را ندارد/);
  assert.match(studio, /prepare\.disabled = !validation\.valid/);
  assert.match(studio, /createContent\.disabled = !validation\.valid/);
});


test("SEO roadmap text fallback parser is present and parses labeled action blocks", () => {
  const start = studio.indexOf("function parseSeoRoadmapText(source) {");
  const end = studio.indexOf("function validateSeoRoadmapActions(actions) {", start);
  assert.ok(start >= 0 && end > start, "text fallback parser must exist before roadmap validation");
  const parserSource = studio.slice(start, end);
  const parseText = vm.runInNewContext("(() => { " + parserSource + "; return parseSeoRoadmapText; })()");
  const periods = ["روزهای ۱ تا ۳۰", "روزهای ۱ تا ۳۰", "روزهای ۱ تا ۳۰", "روزهای ۳۱ تا ۶۰", "روزهای ۳۱ تا ۶۰", "روزهای ۳۱ تا ۶۰", "روزهای ۶۱ تا ۹۰", "روزهای ۶۱ تا ۹۰"];
  const sample = Array.from({ length: 8 }, (_, index) => [
    "A-" + String(index + 1).padStart(2, "0") + ": اقدام " + (index + 1),
    "بازه اجرا: " + periods[index],
    "صفحه هدف: /services",
    "اولویت: P1",
    "مسئول: متخصص سئو",
    "پیش‌نیاز: دسترسی به CMS",
    "خروجی قابل تحویل: صفحه اصلاح‌شده",
    "معیار پذیرش: تأیید مالک",
    "KPI: کلیک ارگانیک",
    "وضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده"
  ].join("\n")).join("\n");
  const parsed = parseText(sample);
  assert.equal(parsed.length, 8);
  assert.equal(parsed[0].id, "A-01");
  assert.equal(parsed[7].id, "A-08");
  assert.equal(parsed[0].period, "روزهای ۱ تا ۳۰");
  assert.equal(parsed[0].target, "/services");
  assert.equal(parsed[0].acceptance, "تأیید مالک");
});

test("SEO strategy request matches the server completeness contract", () => {
  assert.match(studio, /دو ورودی مشخص C-01 و C-02/);
  assert.match(studio, /شناسه‌های K-01 تا K-04/);
  assert.match(studio, /شناسه‌های P-01 تا P-05/);
  assert.match(studio, /«بازه اجرا:/);
  assert.match(studio, /«صفحه هدف:/);
  assert.match(studio, /«مسئول:/);
  assert.match(studio, /«پیش‌نیاز:/);
  assert.match(studio, /«خروجی قابل تحویل:/);
  assert.match(studio, /«معیار پذیرش:/);
  assert.match(studio, /«وضعیت اجرا:/);
  assert.match(studio, /JSON مکمل بلوک‌های متنی است/);
});

test("SEO roadmap parser extracts nested JSON and Persian execution-field aliases", () => {
  const start = studio.indexOf("function parseSeoRoadmapJson(source) {");
  const end = studio.indexOf("function validateSeoRoadmapActions(actions) {", start);
  assert.ok(start >= 0 && end > start, "roadmap parsers must be extractable");
  const parserSource = studio.slice(start, end);
  const parse = vm.runInNewContext("(() => { " + parserSource + "; return parseSeoRoadmapJson; })()", {
    safeArray: value => Array.isArray(value) ? value : []
  });
  const fields = ["بازه اجرا", "صفحه هدف", "مسئول", "پیش‌نیاز", "خروجی", "معیار پذیرش", "شاخص سنجش", "وضعیت"];
  const values = ["روزهای ۱ تا ۳۰", "/services", "متخصص سئو", "دسترسی سایت", "صفحه بهینه‌شده", "تأیید مالک", "تعداد صفحات تکمیل‌شده", "در انتظار اجرا"];
  const periods = ["روزهای ۱ تا ۳۰", "روزهای ۱ تا ۳۰", "روزهای ۱ تا ۳۰", "روزهای ۳۱ تا ۶۰", "روزهای ۳۱ تا ۶۰", "روزهای ۳۱ تا ۶۰", "روزهای ۶۱ تا ۹۰", "روزهای ۶۱ تا ۹۰"];
  const actions = Array.from({ length: 8 }, (_, index) => ({
    شناسه: "A-" + String(index + 1).padStart(2, "0"),
    عنوان: "اقدام " + (index + 1),
    اولویت: "P1",
    ...Object.fromEntries(fields.map((field, fieldIndex) => [field, field === "بازه اجرا" ? periods[index] : (field === "وضعیت" ? "نیازمند اقدام مالک/توسعه‌دهنده" : values[fieldIndex])]))
  }));
  const parsed = parse("گزارش استراتژی\nSEO_ROADMAP_JSON\n" + JSON.stringify({ actions }));
  assert.equal(parsed.length, 8);
  assert.equal(parsed[0].id, "A-01");
  assert.equal(parsed[7].id, "A-08");
  assert.equal(parsed[0].period, values[0]);
  assert.equal(parsed[0].target, values[1]);
  assert.equal(parsed[0].acceptance, values[5]);
});

test("SEO strategy automatically retries an incomplete roadmap and restores the submit button", () => {
  assert.match(studio, /seoStrategyRepairAttempted = false/);
  assert.match(studio, /window\.NAVA_SEO_REQUEST_MODE = "strategy-repair"/);
  assert.match(studio, /تکمیل خودکار ۸ اقدام/);
  assert.match(studio, /seoStrategyRepairInProgress/);
  assert.match(studio, /strategyButton\.disabled = false/);
  assert.match(studio, /دقیقاً ۸ اقدام با شناسه‌های A-01 تا A-08/);
});

test("Search Console report survives refresh within the current tab without persistent local storage", () => {
  assert.ok(studio.includes('const SEO_GSC_SESSION_KEY = "nava.seo.search-console.report.v1"'));
  assert.match(studio, /function persistSeoSearchConsoleImport\(data\)/);
  assert.match(studio, /function restoreSeoSearchConsoleImport\(\)/);
  assert.match(studio, /window\.sessionStorage\.setItem/);
  assert.match(studio, /window\.sessionStorage\?\.getItem/);
  assert.match(studio, /persistSeoSearchConsoleImport\(seoSearchConsoleImport\)/);
  assert.match(studio, /seoSearchConsoleImport = restoreSeoSearchConsoleImport\(\)/);
  assert.doesNotMatch(studio, /localStorage\.(?:setItem|getItem)\([^)]*SEO_GSC_SESSION_KEY/);
});

test("Search Console evidence is rejected when a connected property does not match the target site", () => {
  const start = studio.indexOf("function gscPropertyMatchesSite(siteValue, propertyValue) {");
  const end = studio.indexOf("let seoSearchConsoleImport", start);
  assert.ok(start >= 0 && end > start, "property matching helper must be extractable");
  const helper = studio.slice(start, end).trim();
  const matches = vm.runInNewContext("(" + helper + ")", { URL });
  assert.equal(matches("https://example.com/landing", "https://example.com/"), true);
  assert.equal(matches("https://example.com/blog/post", "https://example.com/blog/"), true);
  assert.equal(matches("https://example.com/blogger", "https://example.com/blog/"), false);
  assert.equal(matches("https://other.example/blog", "https://example.com/"), false);
  assert.equal(matches("https://shop.example.com/", "sc-domain:example.com"), true);
  assert.equal(matches("https://example.net/", "sc-domain:example.com"), false);
  assert.match(studio, /گزارش سرچ کنسول با دامنه\/مسیر سایت هدف تطابق ندارد/);
});
test("SEO strategy summary and full reply are grouped in one theme-aware collapsible panel", () => {
  assert.ok(html.includes('<details class="seo-strategy-panel seo-strategy-group-panel seo-output-disclosure" id="seoStrategyGroupPanel" hidden>'));
  assert.ok(html.includes("<summary>نمایش خلاصه و متن کامل استراتژی</summary>"));
  assert.ok(html.includes('id="seoStrategySummaryPanel"'));
  assert.ok(html.includes('id="seoStrategyFullPanel"'));
  assert.ok(html.includes('id="seoStrategySummary"'));
  assert.ok(html.includes('id="seoStrategyReply"'));
  assert.ok(!html.includes('id="seoActionHistory" aria-live="polite"></div>\\n            </div>\\n          </section>\\n          <details class="seo-strategy-panel'));
  assert.ok(styles.includes("#seoPage #seoStrategyGroupPanel"));
  assert.ok(styles.includes("#seoPage #seoStrategyGroupPanel>#seoStrategyFullPanel"));
  assert.ok(styles.includes("#seoPage #seoManualExportActions button"));
  assert.ok(studio.includes('byId("seoStrategyReply")?.textContent?.trim()'));
  assert.ok(studio.includes('new Blob(["\\uFEFF", JSON.stringify(pack, null, 2)]'));
});


test("SEO action drafts require concrete implementation outputs and expose readiness in the execution package", () => {
  assert.match(studio, /خروجی آماده اعمال/);
  assert.match(studio, /مراحل اجرای گام‌به‌گام/);
  assert.match(studio, /معیار پذیرش و روش آزمون/);
  assert.match(studio, /فقط وقتی فایل و ساختار واقعی آن در شواهد موجود است patch دقیق/);
  assert.match(studio, /function inspectSeoImplementationDraft\(reply\)/);
  assert.match(studio, /readyForOwnerReview: missingSections\.length === 0/);
  assert.match(studio, /requiresAuthorizedCmsOrRepositoryConnection: true/);
  assert.match(studio, /automaticPublishingEnabled: false/);
  assert.match(studio, /codeArtifacts/);
  assert.match(studio, /fileTargets/);
});

test("SEO strategy output stays directly below its form and no empty results tab is exposed", () => {
  const tabSetup = studio.slice(studio.indexOf("function initSeoWorkspaceTabs()"), studio.indexOf("function init()"));
  assert.match(tabSetup, /\{ id: "strategy", label: "استراتژی NAVI"/);
  assert.doesNotMatch(tabSetup, /id: "reports"|نتایج و اقدامات/);
  assert.match(tabSetup, /panels\.strategy\.append\(strategyForm, outputCard\)/);
  assert.doesNotMatch(tabSetup, /panels\.reports\.append\(outputCard\)/);
  assert.match(html, /id="seoNaviOutputCard"/);
});

test("SEO strategy Word, JSON and PDF exports use mobile-compatible download and print fallbacks", () => {
  assert.match(studio, /function downloadSeoBlob\(blob, filename\)/);
  assert.match(studio, /link\.setAttribute\("download", filename\)/);
  assert.match(studio, /downloadSeoBlob\(blob, "NAVA-SEO-Report\.doc"\)/);
  assert.match(studio, /const filename = "NAVA-SEO-Strategy-/);
  assert.match(studio, /await downloadSeoBlob\(blob, filename\)/);
  assert.match(studio, /function printSeoPdfReport\(\)/);
  assert.match(studio, /document\.addEventListener\("click", event =>/);
  assert.doesNotMatch(studio, /window\.open\("about:blank", "_blank"\)/);
  assert.match(studio, /showSeoPrintFallback\(html\)/);
  assert.match(studio, /#seoManualWordExport, #seoManualPdfExport/);
  assert.match(studio, /document\.documentElement\.dataset\.seoExportDelegation/);
});

test("SEO strategy exports support mobile share/download fallback and visible PDF preview", () => {
  assert.match(studio, /navigator\.canShare\?\.\(\{ files: \[file\] \}\)/);
  assert.match(studio, /safeArray\(gsc\.opportunities\)\.slice\(0, 20\)/);
  assert.match(studio, /byId\("seoStrategyReply"\)\?\.textContent\?\.trim\(\) \|\| byId\("seoStrategySummary"\)/);
  assert.match(studio, /navigator\.share\(\{ files: \[file\], title: filename \}\)/);
  assert.match(studio, /seo-export-fallback-link/);
  assert.match(studio, /function showSeoPrintFallback\(html\)/);
  assert.match(studio, /پیش‌نمایش گزارش سئو/);
  assert.match(studio, /چاپ \/ ذخیره PDF/);
  assert.doesNotMatch(studio, /position:fixed;right:0;bottom:0;width:1px;height:1px/);
});

test("SEO roadmap tracking select follows NAVA theme tokens and responsive layout", () => {
  assert.match(studio, /statusSelect\.dataset\.seoActionStatus = action\.id/);
  assert.match(studio, /updateSeoActionCardStatus\(select\.closest\("\.seo-roadmap-action"\), statusValue\)/);
  assert.match(styles, /\.seo-roadmap-status-control select[\s\S]*background-color:var\(--panel2\);color:var\(--text\)/);
  assert.match(styles, /\.seo-roadmap-status-control select option\{background:var\(--panel\);color:var\(--text\)\}/);
});


test("SEO execution center owns the 90-day roadmap, action workspace, task summary, and event history", () => {
  const start = studio.indexOf("function initSeoWorkspaceTabs()");
  const end = studio.indexOf("function init()", start);
  const tabs = studio.slice(start, end);
  assert.match(tabs, /id: "execution", label: "مرکز اجرا"/);
  assert.match(tabs, /historyPanel\.append\(historyTitle, historyHost\)/);
  assert.match(tabs, /panels\.execution\.append\(executionIntro, roadmap, actionWorkspace, historyPanel\)/);
  assert.match(tabs, /activateSeoWorkspace = activate/);
  assert.match(studio, /function renderSeoExecutionSummary\(\)/);
  assert.match(studio, /function recordSeoExecutionEvent\(actionId, type, detail = ""\)/);
  assert.match(studio, /function saveSeoAuditSnapshot\(crawlData\)/);
  assert.match(studio, /مقایسه نتایج ممیزی واقعی/);
  assert.match(studio, /تاریخچه تغییر وضعیت و اجرا/);
  assert.match(html, /id="seoActionToWordPress" hidden/);
  assert.match(html, /seo-studio\.js\?v=seo-roadmap-quality-20261202-1/);
  assert.match(styles, /seo-execution-summary/);
});

test("SEO action-to-WordPress handoff only prefills an eligible complete content draft and never bypasses owner confirmation", () => {
  assert.match(studio, /function extractSeoActionReadyOutput\(reply\)/);
  assert.match(studio, /inspectSeoImplementationDraft\(reply\)\.readyForOwnerReview && readyOutput\.length >= 100/);
  assert.match(studio, /function prepareSeoActionForWordPress\(\)/);
  assert.match(studio, /confirm\.checked = false/);
  assert.ok(studio.includes('activateSeoWorkspace?.("wordpress")'));
  assert.match(studio, /if \(!confirmed\)/);
  assert.match(studio, /confirmed: true, title, content, excerpt/);
  assert.match(studio, /wordpress_draft_created/);
  assert.match(studio, /HTML معنایی سازگار با WordPress/);
});


test("SEO WordPress handoff extracts only the ready-to-apply section between NAVI headings", () => {
  const start = studio.indexOf("function extractSeoActionReadyOutput(reply) {");
  const end = studio.indexOf("function isSeoWordPressDraftAction", start);
  assert.ok(start >= 0 && end > start);
  const extract = vm.runInNewContext("(" + studio.slice(start, end).trim() + ")");
  const reply = [
    "خلاصه اصلاح",
    "توضیح کوتاه",
    "خروجی آماده اعمال",
    "متن نهایی صفحه با توضیحات کافی برای انتشار در وردپرس.",
    "بخش دوم متن صفحه.",
    "مراحل اجرای گام‌به‌گام",
    "۱. بررسی و تأیید مالک"
  ].join("\n");
  assert.match(extract(reply), /متن نهایی صفحه/);
  assert.doesNotMatch(extract(reply), /مراحل اجرای گام‌به‌گام/);
});


test("SEO roadmap text parser accepts Persian digits, Unicode dashes, and IDs embedded in headings", () => {
  const start = studio.indexOf("function parseSeoRoadmapText(source) {");
  const end = studio.indexOf("function validateSeoRoadmapActions(actions) {", start);
  assert.ok(start >= 0 && end > start);
  const parserSource = studio.slice(start, end).trim();
  const parseText = vm.runInNewContext("(() => { " + parserSource + "; return parseSeoRoadmapText; })()");
  const sample = Array.from({ length: 8 }, (_, index) => [
    "### اقدام شماره " + "۰۱۲۳۴۵۶۷۸۹"[index + 1] + " — A–۰" + (index + 1) + ": عنوان اقدام",
    "- **بازه اجرا:** روزهای ۱ تا ۳۰",
    "- **صفحه هدف:** /services",
    "- **مسئول:** متخصص سئو",
    "- **پیش‌نیاز:** دسترسی به CMS",
    "- **خروجی قابل تحویل:** صفحه اصلاح‌شده",
    "- **معیار پذیرش:** تأیید مالک",
    "- **KPI:** کلیک ارگانیک",
    "- **وضعیت اجرا:** نیازمند اقدام مالک"
  ].join("\n")).join("\n");
  const parsed = parseText(sample);
  assert.equal(parsed.length, 8);
  assert.equal(parsed[0].id, "A-01");
  assert.equal(parsed[7].id, "A-08");
  assert.equal(parsed[0].period, "روزهای ۱ تا ۳۰");
  assert.equal(parsed[0].target, "/services");
  assert.equal(parsed[0].kpi, "کلیک ارگانیک");
});

test("SEO execution history helpers are available to strategy rendering before init", () => {
  const initIndex = studio.indexOf("  function init() {");
  const historyIndex = studio.indexOf("  function renderSeoExecutionHistory() {");
  const readHistoryIndex = studio.indexOf("  function readSeoExecutionHistory() {");
  const implementationValidatorIndex = studio.indexOf("  function inspectSeoImplementationDraft(reply) {");
  assert.ok(initIndex > 0 && historyIndex > 0 && readHistoryIndex > 0 && implementationValidatorIndex > 0);
  assert.ok(historyIndex < initIndex, "history renderer must be in the outer SEO studio scope");
  assert.ok(readHistoryIndex < initIndex, "history reader must be in the outer SEO studio scope");
  assert.ok(implementationValidatorIndex < initIndex, "implementation validator must be visible to outer WordPress handoff helpers");
  assert.match(studio, /function renderStrategyVisuals\(reply\)[\s\S]*?renderSeoExecutionHistory\(\)/);
});


test("SEO technical WordPress execution links the roadmap action and marks it complete only after read-back verification", () => {
  assert.ok(studio.includes("function updateSeoExecutionPackageStatus(actionId, status)"));
  assert.ok(studio.includes("pendingSeoWordPressActionId = activeSeoActionId"));
  assert.ok(studio.includes('pendingSeoWordPressActionId = "";\n      setText(byId("seoWordPressTechnicalStatus"), "صفحه هدف در فهرست WordPress پیدا نشد.'));
  assert.ok(studio.includes("const verifiedPage = await loadWordPressPage()"));
  assert.ok(studio.includes("Object.entries(changes).every(([key, value]) =>"));
  assert.ok(studio.includes('writeSeoActionStatus(actionId, "verified")'));
  assert.ok(studio.includes('updateSeoExecutionPackageStatus(actionId, "applied_verified")'));
  assert.ok(studio.includes("wordpress_verification_failed"));
  assert.ok(studio.includes("اصلاح روی سایت اعمال شد و نسخه تازه صفحه با مقادیر پیشنهادی تطبیق دارد"));
  assert.ok(studio.includes("تغییر اعمال و بازخوانی شد؛ ممیزی اثر سئو لازم است"));
});


test("WordPress site-wide content audit is read-only and reports evidence-based content findings", () => {
  const wp = readFileSync(new URL("../modules/wordpress.js", import.meta.url), "utf8");
  assert.match(wp, /url\.pathname === "\/wp\/content-audit" && request\.method === "GET"/);
  assert.match(wp, /status: "publish"/);
  assert.match(wp, /per_page: String\(limit\)/);
  assert.match(wp, /fetchType\("pages"\)/);
  assert.match(wp, /fetchType\("posts"\)/);
  assert.match(wp, /WP_CONTENT_H1_MISSING/);
  assert.match(wp, /WP_CONTENT_IMAGE_ALT_MISSING/);
  assert.match(wp, /WP_CONTENT_NO_INTERNAL_LINKS/);
  assert.match(wp, /WP_CONTENT_DUPLICATE_TITLE/);
  assert.match(wp, /metaDescriptionAvailable: Boolean\(descriptionKey\)/);
  assert.match(html, /id="seoWordPressRunContentAudit"/);
  assert.match(html, /id="seoWordPressContentAuditResults"/);
  assert.match(studio, /async function runWordPressContentAudit\(\)/);
  assert.match(studio, /async function prepareWordPressContentFix\(item, button\)/);
  assert.match(studio, /window\.NAVA_SEO_REQUEST_MODE = "wp-content-fix"/);
  assert.match(studio, /اگر HTML کامل در اختیار تو نیست، content را اصلاً در patch نیاور/);
});

test("WordPress content audit limits scans and never applies content changes automatically", () => {
  const wp = readFileSync(new URL("../modules/wordpress.js", import.meta.url), "utf8");
  const routeStart = wp.indexOf('if (url.pathname === "/wp/content-audit"');
  const routeEnd = wp.indexOf('if (url.pathname === "/wp/pages"', routeStart);
  assert.ok(routeStart >= 0 && routeEnd > routeStart);
  const route = wp.slice(routeStart, routeEnd);
  assert.match(route, /Math\.min\(100/);
  assert.match(route, /status: "publish"/);
  assert.doesNotMatch(route, /method: "POST"/);
  assert.doesNotMatch(route, /wpRequest\([^\n]*\{\s*method:/);
  assert.match(route, /findingsCount/);
  assert.match(route, /scannedAt/);
});


test("guided SEO workflow exposes the complete five-stage journey and executable stage handlers", () => {
  const start = studio.indexOf('const guidedSteps = [');
  const end = studio.indexOf('let guidedMode = false;', start);
  assert.ok(start >= 0 && end > start);
  const steps = studio.slice(start, end);
  assert.deepEqual([...steps.matchAll(/\{ id: "(overview|gsc|strategy|wordpress|execution)"/g)].map(match => match[1]), ["overview", "gsc", "strategy", "wordpress", "execution"]);
  assert.match(studio, /const runGuidedDiscovery = async \(\) =>/);
  assert.match(studio, /body: JSON\.stringify\(\{ url: url\.href, urls: \[\], maxPages: 40 \}\)/);
  assert.match(studio, /if \(id === "gsc"\)[\s\S]*?seoSearchConsoleSync[\s\S]*?seoSearchConsoleConnect/);
  assert.match(studio, /if \(id === "strategy"\)[\s\S]*?strategyForm\.requestSubmit\(\)/);
  assert.match(studio, /if \(id === "wordpress"\)[\s\S]*?seoWordPressConnect/);
  assert.match(studio, /if \(id === "execution"\)[\s\S]*?seoActionWorkspace/);
  assert.match(studio, /const buildGuidedArtifact = activeId =>/);
  assert.match(studio, /schema: "nava\.seo\.guided-stage\.v2"/);
  assert.equal((studio.match(/guidedDownload\?\.addEventListener\("click", downloadGuidedStep\)/g) || []).length, 1);
});


test("SEO execution cannot be manually marked verified without a WordPress read-back", () => {
  assert.match(studio, /owner_reported: "مالک اعلام کرده؛ نیازمند ممیزی"/);
  assert.match(studio, /verified: "تغییر اعمال و بازخوانی شد؛ ممیزی اثر سئو لازم است"/);
  assert.match(studio, /SEO_ACTION_MANUAL_STATUSES = \["planned", "in_progress", "prepared", "wp_draft", "owner_reported"\]/);
  assert.match(studio, /if \(status === "verified"\)[\s\S]*?verified\.disabled = true/);
  assert.match(studio, /value === "completed"[\s\S]*?hasVerifiedWordPressApply[\s\S]*?wordpress_technical_change[\s\S]*?owner_reported/);
  assert.match(studio, /\["اعلام انجام مالک", counts\.owner_reported\]/);
  assert.match(studio, /\["اعمال و بازخوانی‌شده", counts\.verified\]/);
  assert.doesNotMatch(studio, /\["completed",\s*"اعمال‌شده/);
});

 
test("WordPress rollback verifies restored page and media values with a fresh read before marking backups rolled back", () => {
  const wp = readFileSync(new URL("../modules/wordpress.js", import.meta.url), "utf8");
  const start = wp.indexOf('if (url.pathname === "/wp/technical-change/rollback"');
  const end = wp.indexOf('if (url.pathname === "/wp/draft"', start);
  assert.ok(start >= 0 && end > start);
  const route = wp.slice(start, end);
  assert.match(route, /const verifiedMedia = await wpRequest\(row\.site_url, credentials, resource\)/);
  assert.match(route, /verifiedMediaSnapshot\.altText/);
  assert.match(route, /const verifiedRestored = await wpRequest\(row\.site_url, credentials, restoreResource\)/);
  assert.match(route, /beforeFieldsMatch/);
  assert.match(route, /rollback_verification_failed/);
  assert.match(route, /status = 'rolled_back'/);
  assert.ok(route.indexOf("beforeFieldsMatch") < route.lastIndexOf("status = 'rolled_back'"));
  assert.ok(route.indexOf("verifiedMediaSnapshot.altText") < route.indexOf("status = 'rolled_back'"));
});


test("SEO workspace tabs activate their matching panels through direct tab handlers", () => {
  assert.match(studio, /definitions\.forEach\(item => \{\s*const tab = nav\.querySelector\('\[data-seo-workspace-tab=/);
  assert.match(studio, /tab\?\.addEventListener\("click", \(\) => activate\(item\.id\)\)/);
  assert.match(studio, /const strategyShortcut = event\.target\.closest\("\[data-seo-open-strategy\]"\)/);
});

test("SEO strategy generation and repair await authenticated workspace persistence", () => {
  const start = studio.indexOf('window.addEventListener("nava:seo-reply"');
  const end = studio.indexOf('window.addEventListener("nava:seo-error"', start);
  assert.ok(start >= 0 && end > start);
  const handler = studio.slice(start, end);
  assert.match(handler, /if \(window\.NAVA_SEO_REQUEST_MODE === "strategy-repair"\)[\s\S]*?await saveSeoWorkspaceToServer\(\)/);
  assert.match(handler, /window\.NAVA_SEO_REQUEST_MODE = "";\s*seoStrategyRequestPending = false;[\s\S]*?await saveSeoWorkspaceToServer\(\)/);
  assert.match(handler, /clearTimeout\(seoWorkspaceSyncTimer\)/);
});
