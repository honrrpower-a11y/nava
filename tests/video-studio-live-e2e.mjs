import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";

const baseUrl = process.env.NAVA_BASE_URL || "https://honrrpower-a11y.github.io/nava/";
const statePath = process.env.NAVA_PLAYWRIGHT_STATE_PATH || "/tmp/nava-playwright-state.json";
const outputDir = process.env.NAVA_VIDEO_OUTPUT_DIR || "/tmp/nava-video-e2e";
fs.mkdirSync(outputDir, { recursive: true });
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
  console.log("SESSION_REFRESH: authenticated NAVA session renewed.");
} else {
  console.log("SESSION_REFRESH: refresh returned HTTP " + refreshResponse.status + "; trying saved session.");
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ storageState: statePath, acceptDownloads: true });
const page = await context.newPage();
await page.addInitScript(() => {
  window.__navaVideoPlanEvents = [];
  window.addEventListener("nava:navi-reply", event => {
    const detail = event.detail || {};
    window.__navaVideoPlanEvents.push({
      service: detail.service || "",
      videoPlan: detail.videoPlan === true,
      status: String(detail.status || "").slice(0, 500),
      reply: String(detail.reply || "").slice(0, 6000)
    });
  });
  window.addEventListener("nava:navi-error", event => {
    window.__navaVideoPlanEvents.push({ error: String(event.detail?.message || "NAVI error").slice(0, 500) });
  });
});
page.setDefaultTimeout(30000);
const browserErrors = [];
const apiResponses = [];
page.on("pageerror", error => browserErrors.push(String(error?.message || error)));
page.on("response", response => {
  if (/navi|worker|api/i.test(response.url())) apiResponses.push({ url: response.url(), status: response.status() });
});

async function openVideoStudio() {
  let response;
  let deployedVideoPlan = false;
  const deployDeadline = Date.now() + 300000;
  while (Date.now() < deployDeadline && !deployedVideoPlan) {
    const liveUrl = baseUrl + (baseUrl.includes("?") ? "&" : "?") + "nava-e2e=" + Date.now();
    response = await page.goto(liveUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
    assert.ok(response?.ok(), "Live NAVA site did not load: HTTP " + response?.status());
    deployedVideoPlan = await page.evaluate(() => Array.from(document.scripts).some(script => script.src.includes("video-text-only-image-plan-20261203-2")));
    if (!deployedVideoPlan) await page.waitForTimeout(10000);
  }
  assert.ok(deployedVideoPlan, "The updated text/image-only video planner has not reached the live site yet.");
  await page.waitForSelector("#navaVideoEngine", { state: "attached", timeout: 30000 });
  const session = await page.evaluate(() => Boolean(window.NAVA_SEO_CONFIG?.getToken?.() || localStorage.getItem("nava_navi_session")));
  assert.ok(session, "Authenticated NAVA session is not available.");
  await page.evaluate(() => {
    document.querySelector(".nava-access-panel")?.classList.add("is-dismissed");
    document.querySelector("main")?.removeAttribute("inert");
    window.showPage?.("avPage");
    document.querySelector('[data-video-tab="text"]')?.click();
    document.querySelector('[data-build-mode="navi"]')?.click();
  });
  await page.locator("#navaVideoAskNavi").waitFor({ state: "visible" });
}

async function waitForGeneratedVideo(label) {
  try {
    await page.waitForFunction(() => {
      const link = document.querySelector("#navaVideoDownload");
      const result = document.querySelector("#navaVideoResult");
      return Boolean(link && !link.hidden && link.href && result && !result.hidden);
    }, null, { timeout: 300000, polling: 1000 });
  } catch (error) {
    const diagnostic = await page.evaluate(() => ({
      navi: document.querySelector("#navaVideoNaviResult")?.textContent || "",
      status: document.querySelector("#navaVideoStatus")?.textContent || "",
      renderButtonDisabled: document.querySelector("#navaVideoRender")?.disabled,
      resultHidden: document.querySelector("#navaVideoResult")?.hidden,
      downloadHidden: document.querySelector("#navaVideoDownload")?.hidden,
      planEvents: window.__navaVideoPlanEvents || []
    }));
    throw new Error(label + " generation did not produce a downloadable video: " + JSON.stringify(diagnostic) + " | " + error.message);
  }

  const details = await page.evaluate(async () => {
    const video = document.querySelector("#navaVideoOutput");
    const link = document.querySelector("#navaVideoDownload");
    if (video && video.readyState < 1) await new Promise(resolve => {
      video.addEventListener("loadedmetadata", resolve, { once: true });
      setTimeout(resolve, 15000);
    });
    const scene = document.querySelector("#navaVideoStoryList [data-scene-content-mode]");
    return {
      filename: link?.getAttribute("download") || "",
      hrefScheme: link?.href?.slice(0, 5) || "",
      duration: Number(video?.duration || 0),
      width: video?.videoWidth || 0,
      height: video?.videoHeight || 0,
      contentMode: scene?.value || "",
      status: document.querySelector("#navaVideoStatus")?.textContent || "",
      naviStatus: document.querySelector("#navaVideoNaviResult")?.textContent || ""
    };
  });
  assert.ok(details.hrefScheme === "blob:", label + ": output is not a local generated media blob.");
  assert.ok(details.duration > 0, label + ": rendered video has no readable duration.");
  assert.ok(details.width > 0 && details.height > 0, label + ": rendered video has no video dimensions.");
  const downloadPromise = page.waitForEvent("download", { timeout: 30000 });
  await page.locator("#navaVideoDownload").click();
  const download = await downloadPromise;
  const path = outputDir + "/" + label + "-" + download.suggestedFilename();
  await download.saveAs(path);
  const size = fs.statSync(path).size;
  assert.ok(size > 10000, label + ": generated video file is unexpectedly small (" + size + " bytes).");
  const result = { ...details, savedAs: path, bytes: size, suggestedFilename: download.suggestedFilename() };
  console.log("VIDEO_E2E_RESULT " + JSON.stringify({ label, ...result }));
  return result;
}

try {
  // Scenario 1: a written brief, with no image selected.
  await openVideoStudio();
  await page.locator("#navaVideoBrief").fill("یک ویدئوی کوتاه معرفی کافه با تمرکز بر قهوه تازه‌دم، فضای آرام مطالعه و حس گرم و صمیمی. متن فارسی کوتاه و دقیق باشد؛ از ادعای تخفیف یا فروش تضمینی استفاده نکن.");
  const textScenarioMedia = await page.evaluate(() => ({
    photos: document.querySelector("#navaVideoNaviPhotosLabel")?.textContent || "",
    imageCount: document.querySelector("#navaVideoImage")?.files?.length || 0
  }));
  assert.equal(textScenarioMedia.imageCount, 0, "Text-only scenario unexpectedly contains uploaded images.");
  await page.locator("#navaVideoAskNavi").click();
  const textResult = await waitForGeneratedVideo("text-only");
  assert.equal(textResult.contentMode, "text", "Text-only scenario did not create a text scene.");

  // Scenario 2: a real uploaded image, with an intentionally empty brief.
  await openVideoStudio();
  await page.locator("#navaVideoBrief").fill("");
  await page.locator("#navaVideoImage").setInputFiles(process.env.NAVA_TEST_IMAGE || "/tmp/nava-test-coffee.jpg");
  await page.waitForFunction(() => {
    const label = document.querySelector("#navaVideoNaviPhotosLabel")?.textContent || "";
    return label.includes("همه تحلیل شدند");
  }, null, { timeout: 120000, polling: 1000 });
  const imageScenarioMedia = await page.evaluate(() => ({
    photos: document.querySelector("#navaVideoNaviPhotosLabel")?.textContent || "",
    analysisPanel: document.querySelector(".nava-video-analysis-panel")?.textContent || ""
  }));
  assert.ok(imageScenarioMedia.photos.includes("۱ عکس انتخاب شد") || imageScenarioMedia.photos.includes("1 عکس انتخاب شد"), "Image-only scenario did not register the uploaded image.");
  await page.locator("#navaVideoAskNavi").click();
  const imageResult = await waitForGeneratedVideo("image-only");
  assert.ok(["image", "mixed"].includes(imageResult.contentMode), "Image-only input did not create an image-capable scene.");

  assert.deepEqual(browserErrors, [], "Browser runtime errors occurred: " + browserErrors.join(" | "));
  console.log("PASS: live NAVA video studio generated and downloaded a text-only video and an image-only video. " +
    JSON.stringify({ textResult, imageResult, apiResponses }));
} finally {
  await context.close();
  await browser.close();
}
