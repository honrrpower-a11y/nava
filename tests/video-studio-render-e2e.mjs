import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { execFileSync } from "node:child_process";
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
  await page.waitForFunction(() => document.querySelector("#navaVideoEngine")?.dataset.ready === "1", null, { timeout: 30000 });

  await page.evaluate(() => {
    document.querySelector(".nava-access-panel")?.classList.add("is-dismissed");
    document.querySelector("main")?.removeAttribute("inert");
    window.showPage?.("avPage");
    const studioPage = document.querySelector("#avPage");
    if (studioPage) {
      studioPage.hidden = false;
      studioPage.classList.add("active");
      studioPage.style.display = "block";
    }
    const textPanel = document.querySelector("#navaVideoPanelText");
    if (textPanel) {
      textPanel.hidden = false;
      textPanel.classList.add("is-active");
      textPanel.style.display = "block";
    }
    document.querySelector('[data-video-tab="text"]')?.click();
    const root = document.querySelector("#navaVideoEngine");
    if (!root) throw new Error("The production video studio root is missing.");
  });

  await page.evaluate(() => {
    for (const [id, value] of [
      ["navaVideoTitle", "NAVA production render smoke test"],
      ["navaVideoSubtitle", "A real browser-rendered video file"]
    ]) {
      const field = document.querySelector("#" + id);
      field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.waitForFunction(() => {
    const button = document.querySelector("#navaVideoRender");
    return button && !button.disabled;
  }, null, { timeout: 15000 });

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
      title: document.querySelector("#navaVideoTitle")?.value || "",
      subtitle: document.querySelector("#navaVideoSubtitle")?.value || "",
      status: document.querySelector("#navaVideoStatus")?.textContent || "",
      filename: document.querySelector("#navaVideoDownload")?.getAttribute("download") || ""
    };
  });

  assert.ok(metadata.width > 0 && metadata.height > 0, "The output video has no valid video dimensions.");
  assert.ok(metadata.duration >= 7.2 && metadata.duration <= 9.2, "Expected an approximately eight-second video; received " + metadata.duration + " seconds.");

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
  const duration = Number(probe.format?.duration || 0);

  assert.ok(videoTrack, "The downloaded file has no video stream.");
  assert.ok(Number.isFinite(duration) && duration >= 7.2 && duration <= 9.2, "The downloaded file duration is invalid: " + duration);
  assert.ok(Number(videoTrack.width) > 0 && Number(videoTrack.height) > 0, "The encoded video dimensions are invalid.");

  assert.deepEqual(pageErrors, [], "Browser runtime errors occurred: " + pageErrors.join(" | "));
  console.log("VIDEO_STUDIO_RENDER_E2E_PASS " + JSON.stringify({
    ...metadata,
    codec: videoTrack.codec_name,
    probeDuration: duration,
    bytes: fs.statSync(outputPath).size,
    outputPath
  }));
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
