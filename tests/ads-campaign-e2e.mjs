import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";

const baseUrl = process.env.NAVA_BASE_URL || "https://honrrpower-a11y.github.io/nava/";
const statePath = process.env.NAVA_PLAYWRIGHT_STATE_PATH || "/tmp/nava-playwright-state.json";
assert.ok(fs.existsSync(statePath), "NAVA_PLAYWRIGHT_STORAGE_STATE was not supplied.");

const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
const origin = "https://honrrpower-a11y.github.io";
const originState = (state.origins || []).find(item => item.origin === origin);
const tokenItem = originState?.localStorage?.find(item => item.name === "nava_navi_session");
assert.ok(tokenItem?.value, "Saved browser state does not contain a NAVA NAVI session.");

const refreshResponse = await fetch("https://nava-music-api.honrrpower.workers.dev/navi-session-refresh", {
  method: "POST",
  headers: { Origin: origin, Authorization: "Bearer " + tokenItem.value }
});
const refreshPayload = await refreshResponse.json().catch(() => ({}));
if (refreshResponse.ok && refreshPayload.success && refreshPayload.token) {
  tokenItem.value = refreshPayload.token;
  const expiry = String(Date.now() + Number(refreshPayload.expiresIn || 43200) * 1000);
  const expiryItem = originState.localStorage.find(item => item.name === "nava_navi_expiry");
  if (expiryItem) expiryItem.value = expiry;
  else originState.localStorage.push({ name: "nava_navi_expiry", value: expiry });
  fs.writeFileSync(statePath, JSON.stringify(state), { mode: 0o600 });
  console.log("SESSION_REFRESH: authenticated browser state renewed.");
} else {
  console.log("SESSION_REFRESH: existing session refresh returned HTTP " + refreshResponse.status + "; attempting it as supplied.");
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ storageState: statePath });
const page = await context.newPage();
page.setDefaultTimeout(20000);
const browserErrors = [];
const consoleErrors = [];
const apiResponses = [];
const failedRequests = [];
page.on("pageerror", error => browserErrors.push(String(error?.message || error)));
page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
page.on("requestfailed", request => {
  if (/navi|worker|api/i.test(request.url())) failedRequests.push({ url: request.url(), error: request.failure()?.errorText || "unknown" });
});
page.on("response", response => {
  if (/navi|worker|api/i.test(response.url())) apiResponses.push({ url: response.url(), status: response.status() });
});
try {
  const response = await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  assert.ok(response?.ok(), "NAVA live site did not load: HTTP " + response?.status());
  await page.waitForSelector("#adsCampaignForm", { state: "attached", timeout: 30000 });
  const session = await page.evaluate(() => ({
    token: Boolean(window.NAVA_SEO_CONFIG?.getToken?.() || localStorage.getItem("nava_navi_session")),
    page: location.href
  }));
  assert.ok(session.token, "Authenticated NAVA session is not available in the live app.");

  await page.evaluate(() => {
    // The test already verifies the authenticated session above. Isolate the
    // studio form from the homepage's first-visit overlay so this E2E focuses
    // on campaign submission and NAVI response rather than onboarding state.
    document.querySelector(".nava-access-panel")?.classList.add("is-dismissed");
    document.querySelector("main")?.removeAttribute("inert");
    document.querySelectorAll(".page").forEach(page => page.classList.toggle("active", page.id === "adsPage"));
    document.body.classList.add("navi-studio-context");
  });
  const studioThreadReady = await page.evaluate(async () => {
    if (typeof window.activateNaviStudioConversation !== "function") return false;
    return await window.activateNaviStudioConversation("adsPage");
  });
  assert.equal(studioThreadReady, true, "NAVI could not activate a dedicated advertising conversation before the campaign request.");
  await page.locator("#adsCampaignForm").waitFor({ state: "visible", timeout: 15000 });
  const submitFix = await page.locator("#adsCampaignForm").getAttribute("data-ads-submit-fix");
  assert.equal(submitFix, "ads-submit-direct-handler-20261202", "The cache-busted advertising submit handler is not active on the live site.");
  const submitBound = await page.locator("#adsCampaignForm button[type=submit]").getAttribute("data-ads-submit-bound");
  assert.equal(submitBound, "true", "The advertising submit button handler was not bound.");
  await page.locator("#adsProduct").fill("کافه آزمایشی NAVI — قهوه تخصصی");
  await page.locator("#studioTask-ads").selectOption({ label: "معرفی محصول یا خدمت" });
  await page.locator("#studioAudience-ads").fill("کارمندان و دانشجویان اطراف کافه");
  await page.locator("#adsChannels").selectOption({ label: "اینستاگرام و شبکه‌های اجتماعی" });
  await page.locator("#adsCreativeType").selectOption({ label: "عکس و ویدئو با هم" });
  await page.locator("#adsBudget").fill("بودجه آزمایشی؛ بدون خرید رسانه");
  await page.locator("#studioBrief-ads").fill("کافه‌ای با قهوه تازه‌دم، فضای آرام برای مطالعه و اینترنت رایگان. هدف فقط آزمایش طراحی کمپین است؛ ادعای تخفیف یا فروش تضمینی نساز.");
  const formDiagnostics = await page.evaluate(() => {
    const form = document.querySelector("#adsCampaignForm");
    const button = form?.querySelector('button[type="submit"]');
    return {
      formExists: Boolean(form),
      formVisible: Boolean(form && form.getClientRects().length),
      valid: form?.checkValidity(),
      invalidFields: [...(form?.elements || [])].filter(el => !el.checkValidity()).map(el => ({
        id: el.id, name: el.name, value: el.value, message: el.validationMessage
      })),
      buttonDisabled: button?.disabled,
      buttonFormId: button?.form?.id || null,
      buttonParentFormId: button?.closest("form")?.id || null,
      submitDelegateBound: window.__navaAdsSubmitDelegateBound === true,
      submitCaptureVersion: form?.dataset.adsSubmitCaptureBound || "",
      submitEventMethod: typeof form?.dispatchEvent,
      activePage: document.querySelector(".page.active")?.id || document.querySelector(".page:not([hidden])")?.id || "",
      appBuild: [...document.scripts].find(s => s.src.includes("app.js"))?.src || ""
    };
  });
  assert.ok(formDiagnostics.appBuild.includes("app.js?v=video-plan-timeout-visible-20261205-1"),
    "Live index.html still points to an outdated app.js cache version: " + formDiagnostics.appBuild);
  let submitEventSeen = false;
  await page.evaluate(() => {
    const form = document.querySelector("#adsCampaignForm");
    form?.addEventListener("submit", () => { window.__adsCampaignSubmitSeen = true; }, { capture: true, once: true });
    window.__adsCampaignSubmitSeen = false;
    window.__navaAdsCampaignHandlerInvoked = false;
    window.__adsWindowClickSeen = false;
    window.addEventListener("click", event => {
      const target = event.target;
      if (target instanceof Element && target.closest('#adsCampaignForm button[type="submit"]')) {
        window.__adsWindowClickSeen = true;
      }
    }, true);
  });
  await page.locator("#adsCampaignForm button[type=submit]").click();
  submitEventSeen = await page.evaluate(() => Boolean(window.__navaAdsCampaignHandlerInvoked));
  const clickDiagnostics = await page.evaluate(() => ({
    windowClickSeen: Boolean(window.__adsWindowClickSeen),
    submitDelegateBound: window.__navaAdsSubmitDelegateBound === true,
    submitDebug: window.__navaAdsSubmitDebug || null
  }));
  console.log("ADS_FORM_SUBMIT_DIAGNOSTICS " + JSON.stringify({ formDiagnostics, clickDiagnostics, submitEventSeen }));
  assert.ok(submitEventSeen, "Advertising submit button did not invoke the campaign handler.");

  await page.waitForFunction(() => {
    const result = document.querySelector("#adsCampaignResult");
    const actions = document.querySelector("#adsCampaignActions");
    const text = result?.textContent?.trim() || "";
    const status = document.querySelector("#adsCampaignStatus")?.textContent || "";
    return text.length > 500 ||
      text.includes("طراحی کمپین کامل نشد") ||
      status.includes("نتوانست پاسخ کمپین") ||
      Boolean(actions && !actions.hidden && actions.children.length);
  }, null, { timeout: 180000 }).catch(async error => {
    const diagnostic = await page.evaluate(() => ({
      status: document.querySelector("#adsCampaignStatus")?.textContent || "",
      result: document.querySelector("#adsCampaignResult")?.textContent || "",
      sendButton: document.querySelector("#sendNaviMessage")?.textContent || "",
      assistantStatus: document.querySelector("#naviStatus")?.textContent || ""
    }));
    throw new Error("Campaign request did not reach a terminal UI state. " +
      JSON.stringify({ formDiagnostics, clickDiagnostics, submitEventSeen, diagnostic, apiResponses, failedRequests, consoleErrors, browserErrors }) +
      " | " + error.message);
  });
  const campaign = await page.evaluate(() => ({
    result: document.querySelector("#adsCampaignResult")?.textContent?.trim() || "",
    resultVisible: !document.querySelector("#adsCampaignResult")?.hidden,
    status: document.querySelector("#adsCampaignStatus")?.textContent?.trim() || "",
    actionsVisible: !document.querySelector("#adsCampaignActions")?.hidden,
    actions: [...(document.querySelector("#adsCampaignActions")?.querySelectorAll("button") || [])].map(button => button.textContent.trim())
  }));
  console.log("ADS_CAMPAIGN_RESULT " + JSON.stringify({
    chars: campaign.result.length,
    status: campaign.status,
    actions: campaign.actions,
    apiResponses,
    failedRequests,
    consoleErrors,
    preview: campaign.result.slice(0, 900)
  }));
  assert.ok(campaign.resultVisible && campaign.result.length > 500,
    "NAVI did not render a substantive campaign response in the advertising result panel.");
  assert.ok(campaign.actionsVisible, "Campaign handoff actions were not rendered.");
  assert.ok(campaign.actions.some(label => label.includes("تصویر")), "Image/story handoff button is missing.");
  assert.ok(campaign.actions.some(label => label.includes("ویدئو")), "Video handoff button is missing.");

  await page.getByRole("button", { name: /ساخت تصویر و پوستر تبلیغاتی/ }).click();
  await page.locator("#storyPage").waitFor({ state: "visible", timeout: 15000 });
  const imageBrief = await page.locator("#storyInput").inputValue();
  assert.ok(imageBrief.includes("کافه آزمایشی NAVI"), "Campaign product details did not reach the image/story studio.");
  assert.ok(imageBrief.includes("اینستاگرام و شبکه‌های اجتماعی"), "Campaign channel did not reach the image/story studio.");
  console.log("PASS: campaign handoff populated the image/story studio brief.");

  await page.evaluate(() => window.showPage?.("adsPage"));
  await page.locator("#adsCampaignActions").waitFor({ state: "visible", timeout: 15000 });
  await page.getByRole("button", { name: /ساخت ویدئوی تبلیغاتی/ }).click();
  await page.locator("#avPage").waitFor({ state: "visible", timeout: 15000 });
  const videoBrief = await page.locator("#navaVideoBrief").inputValue();
  assert.ok(videoBrief.includes("کافه آزمایشی NAVI"), "Campaign product details did not reach the video studio.");
  assert.ok(videoBrief.includes("اینستاگرام و شبکه‌های اجتماعی"), "Campaign channel did not reach the video studio.");
  assert.ok(videoBrief.includes("طرح و سناریوی کمپین"), "Video handoff omitted the instruction to use the campaign plan.");
  console.log("PASS: campaign handoff populated the video studio brief.");

  assert.deepEqual(browserErrors, [], "Browser runtime errors occurred: " + browserErrors.join(" | "));
  console.log("PASS: authenticated live advertising campaign E2E completed; no ad was published and no media spend was made.");
} finally {
  await context.close();
  await browser.close();
}
