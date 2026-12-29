import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { execFileSync, spawnSync } from "node:child_process";
import { chromium } from "playwright";

const root = process.cwd();
const outputDir = process.env.NAVA_RENDER_E2E_DIR || "/tmp/nava-video-render-e2e";
fs.mkdirSync(outputDir, { recursive: true });

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp3": "audio/mpeg"
};

const server = http.createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url || "/", "http://127.0.0.1").pathname);
  const target = path.resolve(root, "." + pathname);
  if (target !== root && !target.startsWith(root + path.sep)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  fs.readFile(target, (error, data) => {
    if (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500).end("Not found");
      return;
    }
    response.writeHead(200, {
      "Content-Type": types[path.extname(target).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    response.end(data);
  });
});

await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(4178, "127.0.0.1", resolve);
});

const browser = await chromium.launch({
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"]
});
const pageErrors = [];
const page = await browser.newPage({ acceptDownloads: true });
page.setDefaultTimeout(30000);
page.on("pageerror", error => pageErrors.push(String(error?.message || error)));

try {
  const response = await page.goto("http://127.0.0.1:4178/index.html?nava-render-e2e=1", {
    waitUntil: "domcontentloaded",
    timeout: 60000
  });
  assert.ok(response?.ok(), "NAVA index did not load from the local test server.");
  await page.locator("#navaVideoRender").waitFor({ state: "attached" });

  await page.evaluate(() => {
    document.querySelector(".nava-access-panel")?.classList.add("is-dismissed");
    document.querySelector("main")?.removeAttribute("inert");
    window.showPage?.("avPage");
    document.querySelector('[data-video-tab="text"]')?.click();

    // Exercise the production renderer directly with deterministic manual scene data.
    // The test intentionally avoids NAVI/API calls and does not change the live UI.
    const root = document.querySelector("#navaVideoEngine");
    if (!root) throw new Error("The production video studio root is missing.");
    // The smoke test targets the renderer, so expose the same manual editor state
    // that the real "ساخت دستی" tab selects.
    root.querySelectorAll("[data-build-mode]").forEach(tab => {
      const active = tab.dataset.buildMode === "manual";
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    root.classList.remove("navi-build-active");
    root.dataset.buildModeActive = "manual";
    root.querySelectorAll("[data-build-panel]").forEach(panel => {
      panel.hidden = panel.dataset.buildPanel !== "manual";
    });
    const first = root.querySelector("[data-story-scene]");
    if (!first) throw new Error("The production video studio has no initial scene card.");
    const set = (node, selector, value, eventName = "input") => {
      const field = node.querySelector(selector);
      if (!field) throw new Error("Missing renderer test field: " + selector);
      field.value = value;
      field.dispatchEvent(new Event(eventName, { bubbles: true }));
    };
    set(first, "[data-scene-content-mode]", "text", "change");
    set(first, "[data-layer-text]", "آزمون خروجی رسانه نوا؛ صحنه نخست");
    set(first, "[data-story-duration]", "2");
    set(first, "[data-layer-sound]", "impact", "change");

    root.querySelector("#navaVideoAddScene")?.click();
    const cards = root.querySelectorAll("[data-story-scene]");
    if (cards.length !== 2) throw new Error("The production scene editor did not create a second scene.");
    set(cards[1], "[data-scene-content-mode]", "text", "change");
    set(cards[1], "[data-layer-text]", "صحنه دوم؛ پایان کامل ویدئو");
    set(cards[1], "[data-story-duration]", "2");
  });

  const cards = page.locator("#navaVideoStoryList [data-story-scene]");
  assert.equal(await cards.count(), 2, "The production scene editor did not add the second scene.");

  const readiness = await page.evaluate(() => {
    const root = document.querySelector("#navaVideoEngine");
    const canvas = document.querySelector("#navaVideoCanvas");
    const button = document.querySelector("#navaVideoRender");
    return {
      mode: root?.dataset.buildModeActive || "",
      rootClasses: root?.className || "",
      sceneCount: root?.querySelectorAll("[data-story-scene]").length || 0,
      sceneTexts: Array.from(root?.querySelectorAll("[data-layer-text]") || []).map(field => field.value),
      sceneDurations: Array.from(root?.querySelectorAll("[data-story-duration]") || []).map(field => field.value),
      sceneModes: Array.from(root?.querySelectorAll("[data-scene-content-mode]") || []).map(field => field.value),
      layerCounts: Array.from(root?.querySelectorAll("[data-story-scene]") || []).map(card => card.querySelectorAll("[data-story-layer]").length),
      layerTexts: Array.from(root?.querySelectorAll("[data-story-scene]") || []).map(card => Array.from(card.querySelectorAll("[data-layer-text]")).map(field => field.value)),
      mediaRecorder: typeof window.MediaRecorder,
      captureStream: typeof canvas?.captureStream,
      renderDisabled: !!button?.disabled,
      status: document.querySelector("#navaVideoStatus")?.textContent || ""
    };
  });
  assert.equal(readiness.renderDisabled, false, "Production renderer did not become ready: " + JSON.stringify(readiness));

  await page.locator("#navaVideoRender").click();
  await page.waitForFunction(() => {
    const link = document.querySelector("#navaVideoDownload");
    const result = document.querySelector("#navaVideoResult");
    return Boolean(link && !link.hidden && link.href.startsWith("blob:") && result && !result.hidden);
  }, null, { timeout: 120000, polling: 500 });

  const metadata = await page.evaluate(async () => {
    const video = document.querySelector("#navaVideoOutput");
    if (video && video.readyState < 1) {
      await new Promise(resolve => {
        video.addEventListener("loadedmetadata", resolve, { once: true });
        setTimeout(resolve, 15000);
      });
    }
    return {
      duration: Number(video?.duration || 0),
      width: video?.videoWidth || 0,
      height: video?.videoHeight || 0,
      sceneCount: document.querySelectorAll("#navaVideoStoryList [data-story-scene]").length,
      status: document.querySelector("#navaVideoStatus")?.textContent || "",
      filename: document.querySelector("#navaVideoDownload")?.getAttribute("download") || ""
    };
  });

  assert.equal(metadata.sceneCount, 2, "The rendered project lost one of its two scenes.");
  assert.ok(metadata.width > 0 && metadata.height > 0, "The output video has no valid video dimensions.");
  assert.ok(metadata.duration >= 3.2 && metadata.duration <= 5.2, "Expected an approximately four-second video; received " + metadata.duration + " seconds.");

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 30000 }),
    page.locator("#navaVideoDownload").click()
  ]);
  const outputPath = path.join(outputDir, download.suggestedFilename());
  await download.saveAs(outputPath);
  assert.ok(fs.statSync(outputPath).size > 10000, "The rendered video file is unexpectedly small.");

  const probe = JSON.parse(execFileSync("ffprobe", [
    "-v", "error",
    "-show_entries", "stream=codec_type,codec_name,width,height",
    "-show_entries", "format=duration",
    "-of", "json",
    outputPath
  ], { encoding: "utf8" }));
  const videoTrack = (probe.streams || []).find(stream => stream.codec_type === "video");
  const audioTrack = (probe.streams || []).find(stream => stream.codec_type === "audio");
  const duration = Number(probe.format?.duration || 0);

  assert.ok(videoTrack, "The downloaded file has no video stream.");
  assert.ok(Number.isFinite(duration) && duration >= 3.2 && duration <= 5.2, "The downloaded file duration is invalid: " + duration);
  assert.ok(audioTrack, "The selected text sound effect was not included in the exported video.");
  assert.ok(Number(videoTrack.width) > 0 && Number(videoTrack.height) > 0, "The encoded video dimensions are invalid.");

  const volume = spawnSync("ffmpeg", [
    "-hide_banner", "-i", outputPath, "-af", "volumedetect", "-f", "null", "-"
  ], { encoding: "utf8" });
  assert.equal(volume.status, 0, "FFmpeg could not inspect the exported audio stream.");
  const volumeText = (volume.stderr || "") + (volume.stdout || "");
  const meanMatch = volumeText.match(/mean_volume: *(-?[0-9.]+) *dB/);
  const meanVolume = meanMatch ? Number(meanMatch[1]) : -Infinity;
  assert.ok(Number.isFinite(meanVolume) && meanVolume > -55, "The exported audio track is silent or nearly silent: " + meanVolume + " dB.");

  assert.deepEqual(pageErrors, [], "Browser runtime errors occurred: " + pageErrors.join(" | "));
  console.log("VIDEO_STUDIO_RENDER_E2E_PASS " + JSON.stringify({
    ...metadata,
    codec: videoTrack.codec_name,
    audioCodec: audioTrack.codec_name,
    probeDuration: duration,
    meanVolumeDb: meanVolume,
    bytes: fs.statSync(outputPath).size,
    outputPath
  }));
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
