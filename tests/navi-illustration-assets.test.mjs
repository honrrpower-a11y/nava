import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const video = await readFile(new URL("../video-studio.js", import.meta.url), "utf8");
const manifest = JSON.parse(await readFile(new URL("../assets/navi-illustrations/fluent-emoji-3d/manifest.json", import.meta.url), "utf8"));

test("NAVI renderer resolves semantic 3D illustrations from the local manifest", () => {
  assert.equal(manifest.source, "Microsoft Fluent Emoji");
  assert.equal(manifest.license, "MIT");
  assert.equal(manifest.assets.length, 46);
  assert.match(video, /assets\/navi-illustrations\/fluent-emoji-3d\/manifest\.json/);
  assert.match(video, /naviIllustrationIds=\{/);
  assert.match(video, /const illustration=getNaviIllustration\(element\.symbol\)/);
  assert.match(video, /ctx\.drawImage\(illustration,-bw\/2,-bh\/2,bw,bh\)/);
});

test("NAVI keeps a Canvas fallback when a local illustration is unavailable", () => {
  assert.match(video, /naviIllustrationPending/);\n  assert.match(video, /\["png","svg"\]\.includes\(item\?\.format\)/);
  assert.match(video, /image\.onerror=\(\)=>reject/);
  assert.match(video, /else if\(naviIllustrationIds\[element\.symbol\]\)/);
  assert.match(video, /case "icon":\{/);
});

test("NAVI assigns topic-matched local assets without downloading all assets on low-power phones", () => {
  for (const symbol of ["carrot", "broccoli", "avocado", "banana", "brain", "microbe", "microscope", "footprints", "dog", "cat", "mountain", "sun", "laptop", "book", "rocket", "camera", "briefcase", "running-shoe", "running-shirt", "stopwatch", "anatomical-heart", "herb", "seedling", "potted-plant", "chart", "jar", "cookingpot", "utensils"]) {
    const value = symbol === "book" ? "books" : symbol === "chart" ? "chart-increasing" : symbol === "utensils" ? "fork-and-knife" : symbol;
    assert.ok(video.includes(symbol + ':"' + value + '"' ) || video.includes('"' + symbol + '":"' + value + '"' ), "Missing local semantic asset mapping for " + symbol);
  }
  assert.match(video, /if\(!naviIllustrationPending\.has\(id\)\)/);
});
