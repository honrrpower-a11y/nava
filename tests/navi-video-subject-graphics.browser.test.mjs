import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { subjectGalleryDocument, GRAPHIC_SUBJECTS } from "../video-engine/navi-studio/subject-graphics.js";

test("eight subject illustrations render visibly in Chromium without overflow or SVG", async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.setContent(subjectGalleryDocument(), { waitUntil: "load" });
    const result = await page.evaluate(() => {
      const cards = [...document.querySelectorAll(".subject-card")];
      return {
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        lang: document.documentElement.lang,
        direction: getComputedStyle(document.querySelector(".subject-gallery")).direction,
        subjects: cards.map(card => ({
          subject: card.dataset.subject,
          box: (() => { const r = card.getBoundingClientRect(); return { width: r.width, height: r.height, top: r.top, bottom: r.bottom }; })(),
          artVisible: (() => { const art = card.querySelector(".subject-art"); const r = art.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(art).display !== "none"; })()
        })),
        svgCount: document.querySelectorAll("svg,path,circle,rect").length
      };
    });
    assert.equal(result.width, 1080);
    assert.equal(result.height, 1920);
    assert.equal(result.lang, "fa");
    assert.equal(result.direction, "rtl");
    assert.deepEqual(result.subjects.map(x => x.subject), ["food", "fitness", "nature", "education", "technology", "business", "science", "travel"]);
    assert.ok(result.subjects.every(x => x.artVisible && x.box.height > 100 && x.box.bottom <= 1920));
    assert.equal(result.svgCount, 0);
    assert.deepEqual(errors, []);
    const dir = process.env.NAVA_GRAPHICS_PROOF_DIR || "/tmp/nava-graphics-proof";
    await mkdir(dir, { recursive: true });
    await page.screenshot({ path: dir + "/navi-subject-graphics-gallery.png", fullPage: true });
    await writeFile(dir + "/navi-subject-graphics-metrics.json", JSON.stringify(result, null, 2));
  } finally { await browser.close(); }
});
