const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const director = require("../navi-story-director.js");

const html = fs.readFileSync(require.resolve("../experiments/navi-story-animation-lab.html"), "utf8");
const aiRenderer = html.slice(html.indexOf("function aiDirectedVisual"), html.indexOf("function scene("));

function samplePlan() {
  return {
    version: "nava.story.plan.v1",
    intent: "story",
    continuity: "یک گرگ خاکستری با پوزه روشن و گوش‌های نوک‌تیز در شش صحنه با ظاهر ثابت حضور دارد؛ مکان داستان جنگل کوهستانی و رودخانه است.",
    slides: Array.from({ length: 6 }, (_, index) => ({
      headline: "صحنه " + (index + 1),
      body: "گرگ از کنار رودخانه عبور می‌کند.",
      sceneDescription: "جنگل کوهستانی با رودخانه و صخره‌ها",
      characters: [{
        id: "wolf-main", kind: "wolf", x: 52, y: 76, scale: 0.9,
        appearance: "گرگ خاکستری با پوزه روشن، گوش‌های نوک‌تیز و دم پرپشت",
        bodyColor: "#667788", accentColor: "#e8e2d5", facing: "left",
        action: "walking beside the river"
      }],
      elements: [
        { type: "shape", shape: "polygon", x: 0, y: 35, w: 100, h: 40,
          points: [{ x: 0, y: 100 }, { x: 30, y: 8 }, { x: 57, y: 75 }, { x: 100, y: 100 }],
          fill: "#496b58" },
        { type: "shape", shape: "path", x: 5, y: 68, w: 90, h: 22,
          commands: [{ op: "M", p: [0, 40] }, { op: "Q", p: [50, 0, 100, 40] }, { op: "L", p: [100, 100] }, { op: "L", p: [0, 100] }, { op: "Z", p: [] }],
          fill: "#4b9fc2" },
        { type: "text", x: 8, y: 5, w: 84, h: 10, text: "کنار رودخانه" }
      ]
    }))
  };
}

test("AI scenes do not inherit the generic procedural city/neighborhood backdrop", () => {
  assert.match(aiRenderer, /lastStoryPlan&&lastStoryPlan\.profile==="manual-shepherd-story"/);
  assert.match(aiRenderer, /if\(lastStoryPlan&&lastStoryPlan\.profile==="manual-shepherd-story"\)drawStoryEnvironment/);
});

test("AI renderer supports NAVI-authored polygon and curved path geometry", () => {
  assert.match(aiRenderer, /shape==='polygon'/);
  assert.match(aiRenderer, /shape==='path'/);
  assert.match(aiRenderer, /quadraticCurveTo\(\.\.\.v\)/);
  assert.match(html, /src="\.\.\/canvas-animal-figure\.js"/);
});

test("all non-human story actors use the detailed shared animal figure renderer", () => {
  assert.match(aiRenderer, /NavaAnimalFigureRenderer\(ctx/);
  assert.match(aiRenderer, /species:character\.kind/);
  assert.doesNotMatch(aiRenderer, /drawStoryDog\(|drawStorySheep\(|drawStoryWolf\(/);
});

test("the story prompt requests scene-specific depth and substantial environmental composition", () => {
  const directorSource = fs.readFileSync(require.resolve("../navi-story-director.js"), "utf8");
  assert.match(directorSource, /۶ تا ۱۲ عنصر بصری/);
  assert.match(directorSource, /۵ تا ۹ عنصر محیطی/);
  assert.match(directorSource, /هیچ ساختمان\/خیابان نساز/);
  assert.match(directorSource, /shape=polygon/);
  assert.match(directorSource, /گله گوسفند را با شکل‌های محیطی یا متن جایگزین نکن/);
  const backend = fs.readFileSync(require.resolve("../modules/navi.js"), "utf8");
  assert.match(backend, /هر گونه یا گروه حیوانی که کاربر صریحاً در موضوع نام برده/);
});

test("structured polygon/path geometry and animal identity survive plan normalization", () => {
  const plan = director.normalizePlan(samplePlan(), "گرگی در جنگل کنار رودخانه");
  assert.equal(plan.frames.length, 6);
  assert.equal(plan.frames[0].aiSlide.elements[0].points.length, 4);
  assert.equal(plan.frames[0].aiSlide.elements[1].commands[1].op, "Q");
  assert.equal(plan.frames[0].aiSlide.characters[0].kind, "wolf");
  assert.equal(plan.frames[0].aiSlide.characters[0].bodyColor, "#667788");
  assert.equal(plan.frames[0].aiSlide.characters[0].accentColor, "#e8e2d5");
});
