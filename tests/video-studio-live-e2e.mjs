import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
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

async function ensureExtendedFixtures() {
  const secondImage = "/tmp/nava-test-coffee-alt.jpg";
  if (!fs.existsSync(secondImage) || fs.statSync(secondImage).size < 10000) {
    const response = await fetch("https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=1000&h=1400&fit=crop&auto=format&q=85");
    if (!response.ok) throw new Error("Could not download the second live-test image.");
    fs.writeFileSync(secondImage, Buffer.from(await response.arrayBuffer()));
  }
  const musicPath = "/tmp/nava-test-original-music.wav";
  if (!fs.existsSync(musicPath) || fs.statSync(musicPath).size < 10000) {
    const sampleRate = 22050, seconds = 5, samples = sampleRate * seconds;
    const data = Buffer.alloc(samples * 2);
    for (let i = 0; i < samples; i++) {
      const t = i / sampleRate;
      const envelope = Math.max(0, Math.min(1, t / 0.35, (seconds - t) / 0.65));
      const chord = Math.sin(2 * Math.PI * 220 * t) * 0.42 + Math.sin(2 * Math.PI * 277.18 * t) * 0.25 + Math.sin(2 * Math.PI * 329.63 * t) * 0.18;
      data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, chord * envelope)) * 32767), i * 2);
    }
    const header = Buffer.alloc(44);
    header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4);
    header.write("WAVE", 8); header.write("fmt ", 12); header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
    header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 2, 28);
    header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
    header.write("data", 36); header.writeUInt32LE(data.length, 40);
    fs.writeFileSync(musicPath, Buffer.concat([header, data]));
  }
  return { secondImage, musicPath };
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
    deployedVideoPlan = await page.evaluate(() => Array.from(document.scripts).some(script => script.src.includes("video-navi-plan-normalization-20261203-1")));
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

async function waitForGeneratedVideo(label, expectAudio = false) {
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
  const probe = JSON.parse(execFileSync("ffprobe", [
    "-v", "error", "-show_entries", "stream=codec_type,codec_name", "-show_entries", "format=duration", "-of", "json", path
  ], { encoding: "utf8" }));
  const audioStream = (probe.streams || []).find(stream => stream.codec_type === "audio");
  if (expectAudio) {
    assert.ok(audioStream, label + ": selected background music is missing from the downloaded MP4 audio track.");
    assert.ok(Number(probe.format?.duration) > 0, label + ": MP4 audio/video duration is invalid.");
  }
  const result = { ...details, audioCodec: audioStream?.codec_name || "", audioTrack: Boolean(audioStream), savedAs: path, bytes: size, suggestedFilename: download.suggestedFilename() };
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

  assert.deepEqual(browserErrors, [], "Browser runtime errors occurred: " + browserErrors.join(" | "));
  console.log("PASS: live NAVA video studio generated and downloaded all five scenarios: text-only, image-only, one-photo-plus-music, multi-photo-plus-music, and text+photos+music. " +
    JSON.stringify({ textResult, imageResult, onePhotoMusicResult, multiPhotoMusicResult, mixedResult, apiResponses }));
} finally {
  await context.close();
  await browser.close();
}
