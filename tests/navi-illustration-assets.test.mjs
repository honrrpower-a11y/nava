import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const video = await readFile(new URL("../video-studio.js", import.meta.url), "utf8");
const manifest = JSON.parse(await readFile(new URL("../assets/navi-illustrations/fluent-emoji-3d/manifest.json", import.meta.url), "utf8"));

test("NAVI renderer resolves local 3D and 2D illustrations", () => {
  assert.equal(manifest.source, "Microsoft Fluent Emoji");
  assert.equal(manifest.license, "MIT");
  assert.equal(manifest.assets.length, 66);
  assert.equal(manifest.assets.filter(asset => asset.format === "svg").length, 0);
  assert.ok(manifest.additionalSources.some(source => source.name === "Microsoft Fluent Emoji" && source.license === "MIT"));
  assert.ok(video.includes("assets/navi-illustrations/fluent-emoji-3d/manifest.json"));
  assert.ok(video.includes("naviIllustrationIds={"));
  assert.ok(video.includes("const illustration=getNaviIllustration(element.symbol)"));
  assert.ok(video.includes("ctx.drawImage(illustration,-bw/2,-bh/2,bw,bh)"));
  assert.ok(video.includes('item?.format==="png"'));
  assert.ok(!video.includes('["png","svg"].includes(item?.format)'));
});

test("NAVI keeps a Canvas fallback when a local illustration is unavailable", () => {
  assert.ok(video.includes("naviIllustrationPending"));
  assert.ok(video.includes("image.onerror=()=>reject"));
  assert.ok(video.includes("case \"icon\":{"));
});

test("NAVI keeps PNG-backed digital subjects and Canvas-rendered status cues", () => {
  for (const symbol of ["robot", "desktop-computer", "mobile-phone"]) {
    assert.ok(manifest.assets.some(asset => asset.id === symbol && asset.format === "png"), "Missing PNG asset: " + symbol);
    assert.ok(video.includes(symbol), "Missing renderer mapping: " + symbol);
  }
  for (const symbol of ["warning", "error", "success", "info", "chat-bubble", "wifi"]) {
    assert.ok(!manifest.assets.some(asset => asset.id === symbol), "SVG-only asset must not remain in the PNG library: " + symbol);
  }
  assert.ok(video.includes('case "icon":'));
  assert.ok(video.includes("if(!naviIllustrationPending.has(id))"));
});

test("NAVI keeps the established topic mappings", () => {
  for (const symbol of ["carrot", "broccoli", "avocado", "banana", "brain", "microbe", "microscope", "footprints", "dog", "cat", "mountain", "sun", "laptop", "book", "rocket", "camera", "briefcase", "running-shoe", "running-shirt", "stopwatch", "anatomical-heart", "herb", "seedling", "potted-plant", "chart", "jar", "fried-egg-pan", "utensils"]) {
    assert.ok(video.includes(symbol), "Missing local semantic asset mapping for " + symbol);
  }
});
test("NAVI bundles the extended semantic PNG illustration library locally", async () => {
  const ids = ["school", "open-book", "blossom", "deciduous-tree", "sunflower", "hospital", "bicycle", "house-with-garden", "cloud-with-rain", "water-wave", "desktop-computer", "mobile-phone", "robot", "handshake", "bar-chart", "artist-palette", "paintbrush", "pencil", "video-camera", "musical-notes"];
  for (const id of ids) {
    const asset = manifest.assets.find(item => item.id === id && item.format === "png");
    assert.ok(asset, "Missing bundled PNG illustration: " + id);
    await readFile(new URL("../" + asset.path, import.meta.url));
    assert.ok(video.includes(id), "Missing NAVI semantic mapping: " + id);
  }
});

test("NAVI includes people, movement, health and finance PNG illustrations with semantic mappings", async () => {
  const ids = ["person-running", "muscle", "teacher", "scientist", "artist", "money-bag", "banknote", "laptop-computer", "person-health-worker"];
  for (const id of ids) {
    const asset = manifest.assets.find(item => item.id === id && item.format === "png");
    assert.ok(asset, "Missing PNG illustration: " + id);
    await readFile(new URL("../" + asset.path, import.meta.url));
    assert.ok(video.includes(id), "Missing NAVI semantic mapping: " + id);
  }
  assert.ok(manifest.assets.every(asset => asset.format === "png" && asset.path.endsWith(".png")));
});



test("NAVI preloads all scene PNG illustrations before preview and final recording", () => {
  assert.match(video, /async function preloadNaviIllustrations\(story\)/);
  assert.match(video, /await preloadNaviIllustrations\(previewStory\)/);
  assert.match(video, /await preloadNaviIllustrations\(renderStory\)/);
  assert.match(video, /await Promise\.all\(\[\.\.\.symbols\]\.map\(async id=>/);
  assert.match(video, /naviIllustrationCache\.set\(id,image\)/);
  assert.match(video, /if\(illustration\)\{ctx\.drawImage\(illustration/);
});


test("NAVI prompt requires a matching local PNG hero before using generic Canvas primitives", () => {
  assert.match(video, /اگر یک PNG دقیق یا بسیار نزدیک به سوژه وجود دارد، استفاده از آن اجباری است/);
  assert.match(video, /type=icon و symbol دقیق همان شناسه بساز/);
  assert.match(video, /فقط وقتی هیچ PNG دقیق یا نزدیک وجود ندارد، با path و منحنی و primitiveهای Canvas سیلوئت قابل‌شناسایی/);
  assert.doesNotMatch(video, /لازم نیست حتماً از icon آماده استفاده کنی/);
  assert.doesNotMatch(video, /استفاده از icon آماده اجباری نیست/);
});


test("NAVI repair prompt explicitly preserves every required creative brief field", () => {
  for (const field of ["visualDirection", "typographyDirection", "contentOutline", "graphicDirection"]) {
    assert.ok(video.includes(field), "Missing required repair field: " + field);
  }
  assert.match(video, /contentOutline باید آرایه‌ای با دست‌کم دو نکته واقعی/);
});

test("NAVI varies no-photo hero composition beyond a fixed centered halo", () => {
  assert.match(video, /const composition= Math\.abs\(seedHash>>>0\)%4/);
  assert.match(video, /\{x:\.32,y:\.415,scale:\.54,shape:"bracket"\}/);
  assert.match(video, /\{x:\.68,y:\.415,scale:\.54,shape:"orbit"\}/);
  assert.match(video, /shape:"pedestal"/);
  assert.match(video, /scene\?\.graphicReason,scene\?\.graphicDirection/);
});

test("NAVI does not replace scene-authored visual concepts with keyword-based category icons", () => {
  assert.match(video, /The creative model owns scene-specific visual meaning/);
  assert.ok(video.includes("const hasLocalIllustration = Boolean(naviIllustrationIds[normalized])"));
  assert.ok(video.includes("elements.splice(i, 1)"));
  assert.match(video, /اگر تصویرک دقیق در کتابخانه موجود نیست/);
  assert.ok(!video.includes("findSemanticSymbols") && !video.includes("semanticSymbols[0]"));
});

test("NAVI video prompt exposes the actual local PNG inventory and requires a semantic hero icon when a matching asset exists", async () => {
  const navi = await readFile(new URL("../modules/navi.js", import.meta.url), "utf8");
  const requiredIds = ["carrot", "tomato", "brain", "laptop", "desktop-computer", "robot", "person-running", "muscle", "teacher", "scientist", "anatomical-heart", "books", "camera", "musical-notes"];
  for (const id of requiredIds) assert.ok(navi.includes(id + " ("), "NAVI prompt inventory is missing " + id);
  assert.match(navi, /برای هر صحنه بدون عکس، اگر یک PNG دقیق یا بسیار نزدیک در این فهرست وجود دارد، استفاده از آن اجباری است/);
  assert.match(navi, /دست‌کم یک graphicElement با type=icon و symbol برابر شناسه دقیق PNG بساز/);
  assert.match(navi, /هرگز با خط و دایره و مربع عمومی جای سوژه را پر نکن/);
});


test("NAVI labels the cooking PNG by its actual fried-egg pan content", () => {
  const cooking = manifest.assets.find(asset => asset.id === "cookingpot");
  assert.equal(cooking?.label, "ماهیتابه با نیمرو (نماد آشپزی)");
  assert.ok(video.includes('"fried-egg-pan":"cookingpot"'));
  assert.ok(!video.includes('jar:"jar",cookingpot:"cookingpot"'));
});
