import test from "node:test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { composeScene } from "../video-engine/navi-studio/graphics.js";

const outputDir = process.env.NAVA_GRAPHICS_PROOF_DIR || "/tmp/nava-graphics-proof";
const viewport = { width: 1080, height: 1920 };

test("HTML/CSS scene renders in Chromium at 1080x1920 without SVG or overflow", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    const scene = composeScene({
      title: "آموزش تغذیه سالم",
      subtitle: "انتخاب‌های کوچک، تغییرهای بزرگ"
    });
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.setContent(scene.markup, { waitUntil: "load" });

    const result = await page.evaluate(() => {
      const frame = document.querySelector(".nava-frame");
      const content = document.querySelector(".nava-content");
      const title = document.querySelector(".nava-title");
      const subtitle = document.querySelector(".nava-subtitle");
      const frameBox = frame.getBoundingClientRect();
      const contentBox = content.getBoundingClientRect();
      const titleBox = title.getBoundingClientRect();
      const subtitleBox = subtitle.getBoundingClientRect();
      const style = getComputedStyle(frame);
      return {
        documentWidth: document.documentElement.scrollWidth,
        documentHeight: document.documentElement.scrollHeight,
        frame: { width: frameBox.width, height: frameBox.height },
        content: { width: contentBox.width, height: contentBox.height },
        title: { width: titleBox.width, height: titleBox.height, text: title.textContent },
        subtitle: { width: subtitleBox.width, height: subtitleBox.height, text: subtitle.textContent },
        direction: style.direction,
        language: document.documentElement.lang,
        hasSvg: Boolean(document.querySelector("svg, path, circle, rect")),
        visible: [frame, content, title, subtitle].every(el => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0;
        }),
        contentWithinFrame: contentBox.left >= frameBox.left &&
          contentBox.top >= frameBox.top &&
          contentBox.right <= frameBox.right &&
          contentBox.bottom <= frameBox.bottom
      };
    });

    assert.deepEqual(result.frame, viewport, "portrait canvas must be exactly 1080x1920 CSS pixels");
    assert.equal(result.documentWidth, viewport.width, "document must not overflow horizontally");
    assert.equal(result.documentHeight, viewport.height, "document must not overflow vertically");
    assert.equal(result.direction, "rtl");
    assert.equal(result.language, "fa");
    assert.equal(result.hasSvg, false, "scene must use HTML/CSS, not SVG");
    assert.equal(result.visible, true, "all primary scene elements must be visible");
    assert.equal(result.contentWithinFrame, true, "content panel must remain inside the canvas");
    assert.match(result.title.text, /آموزش تغذیه سالم/);
    assert.match(result.subtitle.text, /انتخاب‌های کوچک/);
    assert.deepEqual(pageErrors, [], "browser must not report runtime errors");

    await mkdir(outputDir, { recursive: true });
    await page.screenshot({ path: `${outputDir}/navi-html-css-1080x1920.png`, fullPage: true });
    await import("node:fs/promises").then(fs => fs.writeFile(
      `${outputDir}/navi-html-css-render-metrics.json`,
      JSON.stringify(result, null, 2)
    ));
  } finally {
    await browser.close();
  }
});
