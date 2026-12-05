import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const baseUrl = process.env.NAVA_BASE_URL || "https://honrrpower-a11y.github.io/nava/";
const statePath = "/tmp/nava-playwright-state.json";
const outDir = "/tmp/nava-video-diagnostic";
fs.mkdirSync(outDir, { recursive: true });
assert.ok(fs.existsSync(statePath), "Missing NAVA_PLAYWRIGHT_STORAGE_STATE secret.");

const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
const origin = "https://honrrpower-a11y.github.io";
const originState = (state.origins || []).find(item => item.origin === origin);
const tokenItem = originState?.localStorage?.find(item => item.name === "nava_navi_session");
assert.ok(tokenItem?.value, "Saved session has no nava_navi_session token.");

const refresh = await fetch("https://nava-music-api.honrrpower.workers.dev/navi-session-refresh", {
  method: "POST",
  headers: { Origin: origin, Authorization: "Bearer " + tokenItem.value }
});
const refreshBody = await refresh.json().catch(() => ({}));
if (refresh.ok && refreshBody.success && refreshBody.token) {
  tokenItem.value = refreshBody.token;
  const expiry = String(Date.now() + Number(refreshBody.expiresIn || 43200) * 1000);
  const oldExpiry = originState.localStorage.find(item => item.name === "nava_navi_expiry");
  if (oldExpiry) oldExpiry.value = expiry;
  else originState.localStorage.push({ name: "nava_navi_expiry", value: expiry });
  fs.writeFileSync(statePath, JSON.stringify(state), { mode: 0o600 });
  console.log("SESSION_REFRESH_OK");
} else {
  console.log("SESSION_REFRESH_NOT_CONFIRMED HTTP " + refresh.status);
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ storageState: statePath, acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(30000);
const errors = [];
const failedRequests = [];
const apiResponses = [];
const planEvents = [];
page.on("pageerror", e => errors.push(String(e?.stack || e).slice(0, 2000)));
page.on("requestfailed", r => {
  if (/navi|worker|api/i.test(r.url())) failedRequests.push({ url: r.url(), error: r.failure()?.errorText || "request failed" });
});
page.on("response", r => {
  if (/navi|worker|api/i.test(r.url())) apiResponses.push({ url: r.url(), status: r.status() });
});
await page.addInitScript(() => {
  window.__navaVideoDiagnosticEvents = [];
  for (const name of ["nava:navi-reply", "nava:navi-error"]) {
    window.addEventListener(name, e => {
      const d = e.detail || {};
      window.__navaVideoDiagnosticEvents.push({
        event: name,
        service: d.service || "",
        videoPlan: d.videoPlan === true,
        status: String(d.status || "").slice(0, 500),
        reply: String(d.reply || "").slice(0, 3000),
        message: String(d.message || "").slice(0, 1000)
      });
    });
  }
});
try {
  const url = baseUrl + (baseUrl.includes("?") ? "&" : "?") + "nava-diagnostic=" + Date.now();
  const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  assert.ok(response?.ok(), "Live page failed to load; HTTP " + response?.status());
  await page.waitForSelector("#navaVideoEngine", { state: "attached", timeout: 45000 });
  const sessionPresent = await page.evaluate(() => Boolean(window.NAVA_SEO_CONFIG?.getToken?.() || localStorage.getItem("nava_navi_session")));
  assert.ok(sessionPresent, "Browser did not restore the authenticated NAVA session.");
  const assetInfo = await page.evaluate(() => ({
    scripts: Array.from(document.scripts).map(s => s.src).filter(s => /app\.js|video-studio\.js/.test(s)),
    title: document.title
  }));
  console.log("LIVE_PAGE " + JSON.stringify(assetInfo));
  await page.evaluate(() => {
    document.querySelector(".nava-access-panel")?.classList.add("is-dismissed");
    document.querySelector("main")?.removeAttribute("inert");
    window.showPage?.("avPage");
    document.querySelector('[data-video-tab="text"]')?.click();
    document.querySelector('[data-build-mode="navi"]')?.click();
  });
  await page.locator("#navaVideoAskNavi").waitFor({ state: "visible" });
  await page.locator("#navaVideoBrief").fill("یک ویدیوی عمودی دقیقاً ۸ ثانیه‌ای درباره تمرکز هنگام مطالعه بساز. سه صحنه کوتاه با متن فارسی و طراحی گرافیکی جذاب داشته باشد. بدون عکس و بدون موسیقی.");
  assert.equal(await page.locator("#navaVideoImage").evaluate(el => el.files.length), 0);
  assert.equal(await page.locator("#navaVideoMusic").evaluate(el => el.files.length), 0);
  console.log("SUBMITTING_ONE_REAL_NAVI_VIDEO_PLAN_REQUEST");
  await page.locator("#navaVideoAskNavi").click();

  const deadline = Date.now() + 360000;
  let completed = false;
  while (Date.now() < deadline) {
    const stateNow = await page.evaluate(() => ({
      downloadVisible: Boolean(document.querySelector("#navaVideoDownload") && !document.querySelector("#navaVideoDownload").hidden && document.querySelector("#navaVideoDownload").href),
      resultVisible: Boolean(document.querySelector("#navaVideoResult") && !document.querySelector("#navaVideoResult").hidden),
      status: document.querySelector("#navaVideoStatus")?.textContent || "",
      naviStatus: document.querySelector("#navaVideoNaviResult")?.textContent || "",
      events: window.__navaVideoDiagnosticEvents || [],
      sceneCount: document.querySelectorAll("#navaVideoStoryList [data-story-scene]").length
    }));
    if (stateNow.downloadVisible && stateNow.resultVisible) {
      completed = true;
      console.log("VIDEO_READY " + JSON.stringify(stateNow));
      break;
    }
    const terminalEvent = stateNow.events.some(e => e.event === "nava:navi-error");
    const planReceived = stateNow.events.some(e => e.event === "nava:navi-reply" && e.videoPlan);
    if (terminalEvent) {
      console.log("NAVI_TERMINAL_EVENT " + JSON.stringify(stateNow));
      break;
    }
    if (planReceived && stateNow.sceneCount > 0) {
      console.log("PLAN_RECEIVED_RENDERING " + JSON.stringify(stateNow));
    }
    await page.waitForTimeout(1500);
  }
  if (!completed) {
    const diagnostics = await page.evaluate(() => ({
      status: document.querySelector("#navaVideoStatus")?.textContent || "",
      naviStatus: document.querySelector("#navaVideoNaviResult")?.textContent || "",
      renderDisabled: document.querySelector("#navaVideoRender")?.disabled,
      resultHidden: document.querySelector("#navaVideoResult")?.hidden,
      downloadHidden: document.querySelector("#navaVideoDownload")?.hidden,
      sceneCount: document.querySelectorAll("#navaVideoStoryList [data-story-scene]").length,
      events: window.__navaVideoDiagnosticEvents || []
    }));
    throw new Error("One live NAVI request did not produce a downloadable video within six minutes. DIAGNOSTICS=" + JSON.stringify({ diagnostics, errors, failedRequests, apiResponses }));
  }
  const downloadPromise = page.waitForEvent("download", { timeout: 30000 });
  await page.locator("#navaVideoDownload").click();
  const download = await downloadPromise;
  const file = outDir + "/" + download.suggestedFilename();
  await download.saveAs(file);
  const probe = JSON.parse(execFileSync("ffprobe", ["-v","error","-show_entries","stream=codec_type,codec_name,width,height","-show_entries","format=duration","-of","json",file], { encoding: "utf8" }));
  const stat = fs.statSync(file);
  assert.ok(stat.size > 10000, "Downloaded video is unexpectedly small.");
  assert.ok((probe.streams || []).some(s => s.codec_type === "video"), "Downloaded file has no video stream.");
  assert.ok(Number(probe.format?.duration) > 0, "Downloaded video has invalid duration.");
  console.log("LIVE_VIDEO_DIAGNOSTIC_PASS " + JSON.stringify({ file: download.suggestedFilename(), bytes: stat.size, probe, errors, failedRequests, apiResponses }));
} catch (error) {
  try {
    await page.screenshot({ path: outDir + "/failure.png", fullPage: true });
  } catch {}
  console.error("LIVE_VIDEO_DIAGNOSTIC_FAIL " + String(error?.stack || error));
  console.error("BROWSER_ERRORS " + JSON.stringify(errors));
  console.error("FAILED_REQUESTS " + JSON.stringify(failedRequests));
  console.error("API_RESPONSES " + JSON.stringify(apiResponses));
  process.exitCode = 1;
} finally {
  await context.close();
  await browser.close();
}
