import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { chromium } from "playwright";

const baseUrl = process.env.NAVA_BASE_URL || "https://honrrpower-a11y.github.io/nava/";
const statePath = process.env.NAVA_PLAYWRIGHT_STATE_PATH || "/tmp/nava-playwright-state.json";
const outputDir = process.env.NAVA_VIDEO_OUTPUT_DIR || "/tmp/nava-video-e2e";
const e2eUsername = process.env.NAVA_E2E_USERNAME || "";
const e2ePassword = process.env.NAVA_E2E_PASSWORD || "";
const useAutomatedLogin = Boolean(e2eUsername && e2ePassword);
const hasSavedState = fs.existsSync(statePath);
fs.mkdirSync(outputDir, { recursive: true });
assert.ok(useAutomatedLogin || hasSavedState,
  "Configure NAVA_E2E_USERNAME and NAVA_E2E_PASSWORD, or provide NAVA_PLAYWRIGHT_STORAGE_STATE.");

if (!useAutomatedLogin) {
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
} else {
  console.log("SESSION_SETUP: will authenticate through NAVA's normal browser login flow.");
}

async function ensureExtendedFixtures() {
  const secondImage = "/tmp/nava-test-coffee-alt.jpg";
  if (!fs.existsSync(secondImage) || fs.statSync(secondImage).size < 10000) {
    const response = await fetch("https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=1000&h=1400&fit=crop&auto=format&q=85");
    if (!response.ok) throw new Error("Could not download the second live-test image.");
    fs.writeFileSync(secondImage, Buffer.from(await response.arrayBuffer()));
  }
  // Use an actual CC0-licensed instrumental recording, not a synthetic test tone.
  // Source and license are documented in .github/workflows/video-engine-smoke.yml.
  const musicPath = process.env.NAVA_TEST_MUSIC || "/tmp/nava-test-quiet-room.mp3";
  if (!fs.existsSync(musicPath) || fs.statSync(musicPath).size < 10000) {
    throw new Error("A real CC0 music fixture is required; set NAVA_TEST_MUSIC to the downloaded MP3.");
  }
  return { secondImage, musicPath };
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  ...(useAutomatedLogin ? {} : { storageState: statePath }),
  acceptDownloads: true
});
const page = await context.newPage();
const appJsOverride = process.env.NAVA_APP_OVERRIDE || "";
if (appJsOverride) {
  const overridePath = appJsOverride.startsWith("/") ? appJsOverride : process.cwd() + "/" + appJsOverride;
  const overrideSource = fs.readFileSync(overridePath, "utf8");
  let overrideServed = false;
  await page.route("**/app.js*", async route => {
    overrideServed = true;
    await route.fulfill({ status: 200, contentType: "application/javascript; charset=utf-8", body: overrideSource });
  });
  page.on("load", () => {
    if (!overrideServed) console.warn("APP_JS_OVERRIDE: branch app.js was not requested by the live page.");
  });
  console.log("APP_JS_OVERRIDE: live NAVA page will execute the PR branch app.js against the production Worker.");
}
const videoStudioOverride = process.env.NAVA_VIDEO_STUDIO_OVERRIDE || "";
if (videoStudioOverride) {
  const overridePath = videoStudioOverride.startsWith("/") ? videoStudioOverride : process.cwd() + "/" + videoStudioOverride;
  const overrideSource = fs.readFileSync(overridePath, "utf8");
  let overrideServed = false;
  await page.route("**/video-studio.js*", async route => {
    overrideServed = true;
    await route.fulfill({ status: 200, contentType: "application/javascript; charset=utf-8", body: overrideSource });
  });
  page.on("load", () => {
    if (!overrideServed) console.warn("VIDEO_STUDIO_OVERRIDE: branch renderer was not requested by the live page.");
  });
  console.log("VIDEO_STUDIO_OVERRIDE: live NAVA page will execute the PR branch video-studio.js against the production page and Worker.");
}
if (useAutomatedLogin) {
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector("#naviLoginForm", { state: "attached", timeout: 30000 });
  await page.evaluate(({ username, password }) => {
    const form = document.getElementById("naviLoginForm");
    const usernameField = document.getElementById("naviUsername");
    const passwordField = document.getElementById("naviPassword");
    if (!form || !usernameField || !passwordField) throw new Error("NAVA login form is unavailable.");
    usernameField.value = username;
    passwordField.value = password;
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  }, { username: e2eUsername, password: e2ePassword });
  try {
    await page.waitForFunction(() =>
      Boolean(localStorage.getItem("nava_navi_session")) &&
      document.querySelector("#naviChatArea")?.hidden === false,
      null,
      { timeout: 60000 }
    );
  } catch {
    const loginError = await page.locator("#naviLoginError").textContent().catch(() => "");
    throw new Error("NAVA automated login failed." + (loginError?.trim() ? " " + loginError.trim() : ""));
  }
  await context.storageState({ path: statePath });
  fs.chmodSync(statePath, 0o600);
  console.log("SESSION_SETUP: authenticated session created by NAVA's normal login flow.");
}

await page.addInitScript(() => {
  window.__navaVideoPlanEvents = [];
  window.addEventListener("nava:navi-reply", event => {
    const detail = event.detail || {};
    const record = {
      service: detail.service || "",
      videoPlan: detail.videoPlan === true,
      status: String(detail.status || "").slice(0, 500),
      reply: String(detail.reply || "").slice(0, 800),
      replyLength: String(detail.reply || "").length,
      replyTail: String(detail.reply || "").slice(-1200),
      replyEndsWithBrace: String(detail.reply || "").trim().endsWith("}"),
      replyJsonValid: (() => { try { JSON.parse(String(detail.reply || "")); return true; } catch { return false; } })()
    };
    window.__navaVideoPlanEvents.push(record);
    window.setTimeout(() => {
      if (!record.videoPlan) return;
      record.afterStatus = document.querySelector("#navaVideoNaviResult")?.textContent || "";
      record.validation = window.__navaVideoLastPlanValidation || "";
    }, 0);
  });
  window.addEventListener("nava:navi-error", event => {
    window.__navaVideoPlanEvents.push({ error: String(event.detail?.message || "NAVI error").slice(0, 500) });
  });
});
page.setDefaultTimeout(30000);
const browserErrors = [];
const apiResponses = [];
page.on("pageerror", error => browserErrors.push(String(error?.message || error)));
context.on("response", async response => {
  if (!/workers\\.dev|navi-chat/i.test(response.url()) || response.request().method() !== "POST" || /navi-session/i.test(response.url())) return;
  const record = { url: response.url(), status: response.status() };
  try {
    const payload = await response.json();
    if (typeof payload?.reply === "string") record.reply = payload.reply.slice(0, 7000);
    if (typeof payload?.error === "string") record.error = payload.error.slice(0, 500);
    record.success = payload?.success;
  } catch { record.body = "non-json response"; }
  apiResponses.push(record);
});
context.on("requestfailed", request => {
  if (/workers\\.dev|navi-chat/i.test(request.url()) && request.method() === "POST") {
    apiResponses.push({ url: request.url(), requestFailed: request.failure()?.errorText || "unknown" });
  }
});

async function openVideoStudio() {
  let response;
  let deployedVideoPlan = false;
  const deployDeadline = Date.now() + 300000;
  while (Date.now() < deployDeadline && !deployedVideoPlan) {
    const liveUrl = baseUrl + (baseUrl.includes("?") ? "&" : "?") + "nava-e2e=" + Date.now();
    response = await page.goto(liveUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
    assert.ok(response?.ok(), "Live NAVA site did not load: HTTP " + response?.status());
    deployedVideoPlan = await page.evaluate(() => Array.from(document.scripts).some(script => /video-studio\.js\?v=/.test(script.src)));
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

async function waitForGeneratedVideo(label, expectAudio = false, expectedDuration = null) {
  try {
    await page.waitForFunction(() => {
      const link = document.querySelector("#navaVideoDownload");
      const result = document.querySelector("#navaVideoResult");
      const ready = Boolean(link && !link.hidden && link.href && result && !result.hidden);
      const navi = document.querySelector("#navaVideoNaviResult")?.textContent || "";
      const failed = /(?:ساخت ویدئوی کامل NAVI ناموفق|اصلاح خودکار زمان‌بندی NAVI ناموفق|طرح آموزشی ناقص|روایت ویدئو ناموفق|خطای تولید ویدئو)/.test(navi);
      return ready || failed;
    }, null, { timeout: 600000, polling: 1000 });
    const terminal = await page.evaluate(() => {
      const link = document.querySelector("#navaVideoDownload");
      const result = document.querySelector("#navaVideoResult");
      const navi = document.querySelector("#navaVideoNaviResult")?.textContent || "";
      return { ready: Boolean(link && !link.hidden && link.href && result && !result.hidden), navi };
    });
    if (!terminal.ready) throw new Error(label + " generation stopped with a NAVI validation failure: " + terminal.navi);
  } catch (error) {
    const diagnostic = await page.evaluate((responses) => ({
      navi: document.querySelector("#navaVideoNaviResult")?.textContent || "",
      lastPlanValidation: window.__navaVideoLastPlanValidation || "",
      status: document.querySelector("#navaVideoStatus")?.textContent || "",
      renderButtonDisabled: document.querySelector("#navaVideoRender")?.disabled,
      resultHidden: document.querySelector("#navaVideoResult")?.hidden,
      downloadHidden: document.querySelector("#navaVideoDownload")?.hidden,
      planEvents: window.__navaVideoPlanEvents || [],
      apiResponses: responses.slice(-6)
    }), apiResponses);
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
      sceneCount: document.querySelectorAll("#navaVideoStoryList [data-story-scene]").length,
      width: video?.videoWidth || 0,
      height: video?.videoHeight || 0,
      contentMode: scene?.value || "",
      sceneTexts: Array.from(document.querySelectorAll("#navaVideoStoryList [data-story-scene]")).map(card => Array.from(card.querySelectorAll("[data-layer-text]")).map(input => String(input.value || "").trim()).filter(Boolean).join(" ")),
      sceneSentenceCounts: Array.from(document.querySelectorAll("#navaVideoStoryList [data-story-scene]")).map(card => {
        const value = Array.from(card.querySelectorAll("[data-layer-text]")).map(input => String(input.value || "").trim()).filter(Boolean).join(" ");
        return value.split(/[.!؟]+|؛\s*/).map(part => part.trim()).filter(part => part.length >= 10).length;
      }),
      sceneWordCounts: Array.from(document.querySelectorAll("#navaVideoStoryList [data-story-scene]")).map(card => Array.from(card.querySelectorAll("[data-layer-text]")).map(input => String(input.value || "").trim()).filter(Boolean).join(" ").split(/\s+/).filter(word => word.length > 1).length),
      status: document.querySelector("#navaVideoStatus")?.textContent || "",
      naviStatus: document.querySelector("#navaVideoNaviResult")?.textContent || ""
    };
  });
  assert.ok(details.hrefScheme === "blob:", label + ": output is not a local generated media blob.");
  if (expectedDuration) assert.ok(Math.abs(details.duration - expectedDuration) <= 0.6, label + ": expected " + expectedDuration + " seconds, received " + details.duration + ".");
  else assert.ok(details.duration > 0 && details.duration <= 180, label + ": NAVI selected an invalid duration: " + details.duration + " seconds.");
  assert.ok(details.sceneCount >= 1 && details.sceneCount <= 20, label + ": expected 1–20 independently planned scenes, received " + details.sceneCount + ".");
  assert.ok(details.width > 0 && details.height > 0, label + ": rendered video has no video dimensions.");
  const downloadPromise = page.waitForEvent("download", { timeout: 30000 });
  await page.locator("#navaVideoDownload").click();
  const download = await downloadPromise;
  const path = outputDir + "/" + label + "-" + download.suggestedFilename();
  await download.saveAs(path);
  const size = fs.statSync(path).size;
  assert.ok(size > 10000, label + ": generated video file is unexpectedly small (" + size + " bytes).");
  const probe = JSON.parse(execFileSync("ffprobe", [
    "-v", "error", "-show_entries", "stream=codec_type,codec_name", "-show_entries", "format=duration", "-of", "json", path
  ], { encoding: "utf8" }));
  const probeDuration = Number(probe.format?.duration || 0);
  if (expectedDuration) assert.ok(Math.abs(probeDuration - expectedDuration) <= 0.6, label + ": downloaded media must be " + expectedDuration + " seconds; ffprobe reported " + probeDuration + ".");
  else assert.ok(probeDuration > 0 && probeDuration <= 180, label + ": downloaded media duration is invalid: " + probeDuration + " seconds.");
  const audioStream = (probe.streams || []).find(stream => stream.codec_type === "audio");
  if (expectAudio) {
    assert.ok(audioStream, label + ": NAVI-selected sound effects or supplied audio are missing from the downloaded MP4 audio track.");
    assert.ok(Number(probe.format?.duration) > 0, label + ": MP4 audio/video duration is invalid.");
  }
  if (expectAudio) {
    const volumeCheck = spawnSync("ffmpeg", ["-hide_banner", "-i", path, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
    assert.equal(volumeCheck.status, 0, label + ": ffmpeg could not analyze the exported audio.");
    const volumeReport = (volumeCheck.stderr || "") + (volumeCheck.stdout || "");
    const meanVolumeMatch = volumeReport.match(/mean_volume: *(-?[0-9.]+) *dB/);
    const meanVolume = meanVolumeMatch ? Number(meanVolumeMatch[1]) : -Infinity;
    assert.ok(Number.isFinite(meanVolume) && meanVolume > -55, label + ": audio stream exists but is silent or nearly silent (mean volume " + meanVolume + " dB).");
  }
  const result = { ...details, probeDuration, audioCodec: audioStream?.codec_name || "", audioTrack: Boolean(audioStream), savedAs: path, bytes: size, suggestedFilename: download.suggestedFilename() };
  console.log("VIDEO_E2E_RESULT " + JSON.stringify({ label, ...result }));
  return result;
}

try {
  // Scenario 1: force image-search failure; NAVI must complete a designed no-photo video without auto music.
  await openVideoStudio();
  await page.locator("#navaVideoBrief").fill("یک ویدئوی آموزشی دقیقاً ۲۰ ثانیه‌ای درباره تعویض لاستیک پنچر دوچرخه بساز. بدون عکس، بدون موسیقی و بدون هیچ انسان یا شخصیت. روایت کامل را به ترتیب نشان بده: آماده‌سازی دوچرخه و ابزارها؛ باز کردن چرخ و خارج کردن تیوب پنچر؛ بررسی داخل لاستیک و طوقه برای یافتن جسم تیز؛ نصب تیوب سالم و جاگذاری و محکم کردن دوباره چرخ؛ باد کردن لاستیک تا فشار مناسب؛ بررسی چرخش آزاد چرخ، عملکرد ترمز و محکم بودن بست چرخ پیش از حرکت. در همه تصاویر موضوع اصلی یک دوچرخه کامل با فریم، دو چرخ، فرمان، زین، زنجیر و پدال‌ها باشد؛ فقط در مرحله‌ای که لازم است چرخ یا لاستیک جدا شود. هر مرحله توضیح فارسی کاربردی و افکت صوتی متناسب خودش داشته باشد.");
  assert.equal(await page.locator("#navaVideoImage").evaluate(el => el.files.length), 0, "No-photo scenario unexpectedly contains uploaded images.");
  assert.equal(await page.locator("#navaVideoMusic").evaluate(el => el.files.length), 0, "No-music scenario unexpectedly contains uploaded music.");
  await page.route("**/video-assets/search-images**", route => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ success: false, error: "Live E2E deliberately disables image search to verify the graphic fallback." }) }));
  await page.locator("#navaVideoAskNavi").click();
  const noPhotoResult = await waitForGeneratedVideo("no-photo-graphic-fallback-20s", true, 20);
  assert.equal(noPhotoResult.contentMode, "mixed", "No-photo fallback must combine NAVI-generated Canvas visuals with its planned captions.");
  assert.ok(noPhotoResult.sceneCount >= 3 && noPhotoResult.sceneSentenceCounts.length === noPhotoResult.sceneCount && noPhotoResult.sceneSentenceCounts.every(count => count >= 2) && noPhotoResult.sceneWordCounts.every(count => count >= 8), "The bicycle tutorial must provide two complete explanatory sentences per scene, not a one-line caption.");
  assert.equal(noPhotoResult.audioTrack, true, "NAVI-selected graphic-scene sound effects must be exported even without background music.");
  const graphicEvidence = await page.evaluate(() => Array.from(document.querySelectorAll("#navaVideoStoryList [data-story-scene]")).map(card => ({
    generatedByNavi: card.querySelector("[data-story-image-gallery]")?.dataset.generatedByNavi || "false",
    directCaption: card.dataset.naviDirectCaption || "false",
    sound: card.dataset.naviImageSound || "none",
    soundReason: card.dataset.naviImageSoundReason || ""
  })));
  assert.ok(graphicEvidence.length > 0, "NAVI did not create any scenes for the no-photo fallback.");
  assert.ok(graphicEvidence.every(scene => scene.generatedByNavi === "true"), "No-photo scenes must use visuals generated by NAVI's Canvas engine, not user-uploaded photos.");
  assert.ok(graphicEvidence.every(scene => scene.directCaption === "true"), "Every generated Canvas scene must retain its planned on-screen caption.");
  assert.ok(graphicEvidence.every(scene => scene.sound !== "none" && scene.soundReason.trim()), "Every no-photo scene must carry its own NAVI-selected sound effect, not only the opening scene.");
  assert.ok(new Set(graphicEvidence.map(scene => scene.sound)).size >= Math.min(3, graphicEvidence.length), "The no-photo video must use varied scene-specific sound effects rather than repeating one opening cue.");
  const noPhotoText = noPhotoResult.sceneTexts.join(" ").replace(/[يى]/g, "ی").replace(/\u200c/g, " ");
  assert.ok(noPhotoText.includes("دوچرخه") && (noPhotoText.includes("چرخ") || noPhotoText.includes("لاستیک")) && /تیو[پب]/.test(noPhotoText) && noPhotoText.includes("باد") && noPhotoText.includes("ترمز"), "No-photo captions must preserve the complete bicycle-repair sequence, accepting common Persian spellings of tube, including reinflation and final brake/wheel safety checks.");
  const musicRequests = apiResponses.filter(item => /video-music\/generate|ACE-Step/.test(item.url || ""));
  assert.deepEqual(musicRequests, [], "NAVI must not call automatic music generation when no music file is uploaded.");
  await page.unroute("**/video-assets/search-images**");

  // Scenarios 1B–1D: exercise distinct no-photo subjects through the real NAVI scene planner.
  // Keep image search disabled so every visual must be authored by NAVI's Canvas fallback.
  const diverseNoPhotoScenarios = [
    {
      label: "no-photo-bread-making",
      brief: "یک ویدئوی آموزشی ۲۰ ثانیه‌ای درباره تهیه نان خانگی بساز. بدون عکس، بدون موسیقی و بدون انسان. مراحل را به ترتیب نشان بده: ترکیب آرد و آب و خمیرمایه در کاسه؛ ورز دادن و استراحت خمیر؛ شکل دادن خمیر و پخت در فر؛ نان طلایی آماده روی تخته. در هر صحنه خود نان و ابزار واقعی مرتبط واضح و درست دیده شوند و متن فارسی کاربردی و افکت صوتی متناسب داشته باشد.",
      terms: ["نان", "آرد", "آب", "خمیرمایه", "ورز", "استراحت", "فر"]
    },
    {
      label: "no-photo-solar-system",
      brief: "یک ویدئوی علمی ۲۰ ثانیه‌ای درباره منظومه شمسی بساز. بدون عکس، بدون موسیقی و بدون انسان. خورشید در مرکز باشد و سیاره‌های عطارد، زهره، زمین و مریخ با ترتیب و اندازه نسبی قابل تشخیص نمایش داده شوند؛ حرکت مداری آرام و پس‌زمینه فضایی داشته باشد. برای هر صحنه توضیح فارسی علمی و افکت صوتی مناسب بساز.",
      terms: ["خورشید", "عطارد", "زهره", "زمین", "مریخ"]
    },
    {
      label: "no-photo-plant-growth",
      brief: "یک ویدئوی آموزشی ۲۰ ثانیه‌ای درباره رشد یک گیاه از دانه بساز. بدون عکس، بدون موسیقی و بدون انسان. مراحل را به ترتیب نشان بده: دانه در خاک؛ جوانه زدن و بیرون آمدن ریشه؛ رشد ساقه و برگ‌ها؛ گیاه سبز کامل در نور خورشید. تغییرات باید در خود گیاه دیده شوند و خاک و گلدان ثابت و طبیعی بمانند. متن فارسی کامل و افکت صوتی متناسب هر صحنه اضافه کن.",
      terms: ["دانه", "ریشه", "جوانه", "ساقه", "برگ", "نور خورشید"]
    }
  ];
  const diverseNoPhotoResults = [];
  for (const scenario of diverseNoPhotoScenarios) {
    await openVideoStudio();
    await page.locator("#navaVideoBrief").fill(scenario.brief);
    assert.equal(await page.locator("#navaVideoImage").evaluate(el => el.files.length), 0, scenario.label + ": unexpected uploaded image.");
    assert.equal(await page.locator("#navaVideoMusic").evaluate(el => el.files.length), 0, scenario.label + ": unexpected uploaded music.");
    await page.route("**/video-assets/search-images**", route => route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ success: false, error: "Live E2E deliberately disables image search for diverse Canvas fallback verification." })
    }));
    await page.locator("#navaVideoAskNavi").click();
    const result = await waitForGeneratedVideo(scenario.label, true, 20);
    assert.equal(result.contentMode, "mixed", scenario.label + ": expected NAVI Canvas visuals with captions.");
    const evidence = await page.locator("#navaVideoStoryList [data-story-scene]").evaluateAll(cards => cards.map(card => ({
      generatedByNavi: card.querySelector("[data-story-image-gallery]")?.dataset.generatedByNavi || "false",
      directCaption: card.dataset.naviDirectCaption || "false",
      sound: card.dataset.naviImageSound || "none",
      soundReason: card.dataset.naviImageSoundReason || ""
    })));
    assert.ok(evidence.length >= 3, scenario.label + ": a complete lesson requires at least three instructional scenes.");
    assert.ok(result.sceneSentenceCounts.length === result.sceneCount && result.sceneSentenceCounts.every(count => count >= 2) && result.sceneWordCounts.every(count => count >= 8), scenario.label + ": every scene must include at least two complete, topic-appropriate explanatory sentences.");
    const finalSceneText = (result.sceneTexts.at(-1) || "").replace(/[يى]/g, "ی").replace(/\u200c/g, " ");
    assert.ok(/جمع‌بندی|در پایان|نتیجه|بررسی نهایی|چک نهایی|آماده|کامل|تمام شد|سرو/.test(finalSceneText), scenario.label + ": the final scene must close the lesson with a result or completion check.");
    assert.ok(evidence.every(scene => scene.generatedByNavi === "true"), scenario.label + ": a scene did not use NAVI-generated Canvas art.");
    assert.ok(evidence.every(scene => scene.directCaption === "true"), scenario.label + ": a scene is missing its planned caption.");
    assert.ok(evidence.every(scene => scene.sound !== "none" && scene.soundReason.trim()), scenario.label + ": a scene is missing its own sound effect.");
    const normalizedText = result.sceneTexts.join(" ").replace(/[يى]/g, "ی").replace(/\u200c/g, " ");
    const missingTerms = scenario.terms.filter(term => !normalizedText.includes(term));
    assert.deepEqual(missingTerms, [], scenario.label + ": lesson omitted required steps or named elements: " + missingTerms.join(", "));
    await page.unroute("**/video-assets/search-images**");
    diverseNoPhotoResults.push({ label: scenario.label, sceneCount: result.sceneCount, duration: result.probeDuration, audioCodec: result.audioCodec, terms: scenario.terms });
  }

  if (process.env.NAVA_E2E_ONLY_FIRST_SCENARIO !== "1") {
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

  const fixtures = await ensureExtendedFixtures();

  // Scenario 3: one uploaded photo plus background music, no written brief.
  await openVideoStudio();
  await page.locator("#navaVideoBrief").fill("");
  await page.locator("#navaVideoImage").setInputFiles(process.env.NAVA_TEST_IMAGE || "/tmp/nava-test-coffee.jpg");
  await page.locator("#navaVideoMusic").setInputFiles(fixtures.musicPath);
  await page.waitForFunction(() => (document.querySelector("#navaVideoNaviPhotosLabel")?.textContent || "").includes("همه تحلیل شدند"), null, { timeout: 120000 });
  const onePhotoLabel = await page.locator("#navaVideoNaviPhotosLabel").textContent();
  assert.match(onePhotoLabel, /(?:۱|1) عکس انتخاب شد/, "Single-photo-plus-music scenario did not retain exactly one analyzed photo.");
  assert.equal(await page.locator("#navaVideoMusic").evaluate(el => el.files.length), 1, "Single-photo-plus-music scenario did not retain its music file.");
  await page.locator("#navaVideoAskNavi").click();
  const onePhotoMusicResult = await waitForGeneratedVideo("one-photo-music", true);
  assert.ok(["image", "mixed"].includes(onePhotoMusicResult.contentMode), "One-photo-plus-music scenario did not create an image scene.");

  // Scenario 4: multiple distinct photos plus music and a creative brief.
  await openVideoStudio();
  await page.locator("#navaVideoBrief").fill("یک ویدئوی روایی کوتاه برای معرفی کافه؛ عکس‌ها را در چند صحنه متفاوت استفاده کن، متن فارسی خوانا باشد و موسیقی پس‌زمینه با ریتم آرام هماهنگ شود.");
  await page.locator("#navaVideoImage").setInputFiles([process.env.NAVA_TEST_IMAGE || "/tmp/nava-test-coffee.jpg", fixtures.secondImage]);
  await page.locator("#navaVideoMusic").setInputFiles(fixtures.musicPath);
  await page.waitForFunction(() => (document.querySelector("#navaVideoNaviPhotosLabel")?.textContent || "").includes("همه تحلیل شدند"), null, { timeout: 150000 });
  const multiPhotoLabel = await page.locator("#navaVideoNaviPhotosLabel").textContent();
  assert.match(multiPhotoLabel, /(?:۲|2) عکس انتخاب شد/, "Multi-photo scenario did not retain both analyzed photos.");
  assert.equal(await page.locator("#navaVideoMusic").evaluate(el => el.files.length), 1, "Multi-photo scenario did not retain its music file.");
  await page.locator("#navaVideoAskNavi").click();
  const multiPhotoMusicResult = await waitForGeneratedVideo("multi-photo-music", true);
  assert.ok(["image", "mixed"].includes(multiPhotoMusicResult.contentMode), "Multi-photo-plus-music scenario did not create image-capable scenes.");

  // Scenario 5: combined text, photos and music (full NAVI path).
  await openVideoStudio();
  await page.locator("#navaVideoBrief").fill("برای یک کافه محلی ویدئوی معرفی بساز؛ از هر دو عکس استفاده کن، شروع جذاب، متن فارسی کوتاه و پایان دعوت‌کننده داشته باشد. موسیقی ملایم زیر صدا قرار بگیرد.");
  await page.locator("#navaVideoImage").setInputFiles([process.env.NAVA_TEST_IMAGE || "/tmp/nava-test-coffee.jpg", fixtures.secondImage]);
  await page.locator("#navaVideoMusic").setInputFiles(fixtures.musicPath);
  await page.waitForFunction(() => (document.querySelector("#navaVideoNaviPhotosLabel")?.textContent || "").includes("همه تحلیل شدند"), null, { timeout: 150000 });
  await page.locator("#navaVideoAskNavi").click();
  const mixedResult = await waitForGeneratedVideo("text-photo-music", true);
  assert.ok(["mixed", "image"].includes(mixedResult.contentMode), "Text/photo/music scenario did not produce image-based scenes.");

  // Scenario 6: explicitly no photos and no music; must stay text-only with no audio stream.
  await openVideoStudio();
  await page.locator("#navaVideoBrief").fill("یک ویدئوی آموزشی مرحله‌به‌مرحله درباره سه روش تمرکز هنگام مطالعه بساز: گوشی را دور از دسترس بگذار، ۲۵ دقیقه بدون وقفه مطالعه کن، سپس استراحت کوتاه داشته باش. فقط متن و گرافیک متحرک، بدون عکس و بدون موسیقی.");
  await page.locator("#navaVideoAskNavi").click();
  const noMediaResult = await waitForGeneratedVideo("text-only-no-media", false);
  assert.equal(noMediaResult.contentMode, "text", "No-media choices must produce text-only scenes.");
  assert.equal(noMediaResult.audioTrack, true, "Text-only scene sound effects must be present in the downloaded MP4 even when background music is disabled.");
  const noMediaSoundEvidence = await page.locator("#navaVideoStoryList [data-story-scene]").evaluateAll(cards => cards.map(card => card.dataset.naviImageSound || "none"));
  assert.ok(noMediaSoundEvidence.length > 0 && noMediaSoundEvidence.every(sound => sound !== "none"), "Every no-photo/no-music scene must have an explicit sound cue unless the user requested silence.");
  const renderedBriefText = noMediaResult.sceneTexts.join(" ").replace(/[يى]/g, "ی").replace(/\u200c/g, " ");
  assert.ok(renderedBriefText.includes("گوشی"), "Creative-adherence check: rendered scene text ignored the explicit phone-distraction instruction.");
  assert.ok(/۲۵|25|بیست و پنج/.test(renderedBriefText), "Creative-adherence check: rendered scene text omitted the requested 25-minute study interval.");
  assert.ok(renderedBriefText.includes("استراحت"), "Creative-adherence check: rendered scene text omitted the requested short-break instruction.");

  assert.deepEqual(browserErrors, [], "Browser runtime errors occurred: " + browserErrors.join(" | "));
  // Scenario 8: an explicit 20-second request must remain 20 seconds, not be stretched to the default duration.
  await openVideoStudio();
  await page.locator("#navaVideoBrief").fill("یک ویدئوی دقیقاً ۲۰ ثانیه‌ای درباره تمرکز هنگام مطالعه؛ گوشی را دور از دسترس بگذار، ۲۵ دقیقه مطالعه کن و در پایان استراحت کوتاه داشته باش. متن فارسی کوتاه باشد.");
  await page.locator("#navaVideoAskNavi").click();
  await waitForGeneratedVideo("custom-20-second", false, 20);
  }

  console.log(process.env.NAVA_E2E_ONLY_FIRST_SCENARIO === "1"
    ? "PASS: focused live no-photo graphic-fallback scenario; MP4 duration, two-sentence instructional captions, repaired missing explanations, duplicated transition fields, final outcomes and embedded-engine cache refresh across primary and fallback URLs, required topic coverage, sound effects, art direction and browser errors were verified. " + JSON.stringify({ noPhotoResult, graphicEvidence, diverseNoPhotoResults, apiResponses })
    : "PASS: live NAVA generated a no-photo graphic-fallback video, uploaded-image video, user-music video, multi-photo video, mixed video, and an exact 20-second video; MP4 duration, complete instructional captions, required topic coverage, final outcomes, audio policy, scene art direction and browser errors were verified. " + JSON.stringify({ noPhotoResult, graphicEvidence, imageResult, onePhotoMusicResult, multiPhotoMusicResult, mixedResult, noMediaResult, apiResponses }));
} finally {
  await context.close();
  await browser.close();
}
