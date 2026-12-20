import test from "node:test";
import assert from "node:assert/strict";
import { getNaviMessageLimit, parseNaviGeminiResponse, validateNaviCompositionReply } from "../modules/navi.js";

test("only explicit composition handoffs on composePage receive the composition message limit", () => {
  assert.equal(getNaviMessageLimit({ compositionNavi: true }, "composePage"), 24000);
  assert.equal(getNaviMessageLimit({ compositionNavi: true }, "homePage"), 12000);
  assert.equal(getNaviMessageLimit({ compositionNavi: false }, "composePage"), 12000);
  assert.equal(getNaviMessageLimit({}, "composePage"), 12000);
});

test("structured composition proposals survive NAVI's outer response envelope", () => {
  const proposal = {
    kind: "nava-composition-proposal",
    summary: "ملودی با قوس آرام و فرود مشخص.",
    analysis: {
      keyAndMode: "لا مینور؛ متناسب با حس درخواستی.",
      harmony: "حرکت هارمونیک با فرود روشن.",
      melodyAndForm: "موتیف کوتاه با تنوع کنترل‌شده.",
      rhythmAndPhrasing: "جایگاه ریتمیک حفظ شده است.",
      instrumentation: "پیانو.",
      tradeoffs: "ریتم در این نسخه ثابت می‌ماند."
    },
    proposal: {
      bpm: 104,
      melody: [{ midi: 69, bar: 0, beat: 0, beats: 1 }],
      chords: [[45, 48, 52]]
    }
  };
  const envelope = JSON.stringify({
    reply: JSON.stringify(proposal),
    officeAction: null,
    navigation: null,
    memoryProposals: []
  });
  const parsed = parseNaviGeminiResponse(envelope);
  assert.equal(parsed.structured, true);
  assert.deepEqual(JSON.parse(parsed.reply), proposal);
});


function buildSixteenBarComposition(meter = "4/4") {
  const melody = Array.from({ length: 64 }, (_, index) => ({
    midi: [67, 69, 71, 74][index % 4],
    bar: Math.floor(index / 4),
    beat: [0, 0.75, 1.5, 2.5][index % 4],
    beats: 0.5,
    velocity: 82
  }));
  const chords = Array.from({ length: 32 }, (_, index) =>
    [[55, 59, 62], [57, 60, 64], [59, 62, 66], [53, 57, 60]][index % 4]
  );
  const bass = Array.from({ length: 16 }, (_, bar) => ({
    midi: [43, 40, 36, 38][bar % 4], bar, beat: 0, beats: 2, velocity: 78
  }));
  const harmony = Array.from({ length: 48 }, (_, index) => ({
    midi: [[55, 59, 62], [57, 60, 64], [59, 62, 66]][Math.floor(index / 3) % 3][index % 3],
    bar: Math.floor(index / 3), beat: 0, beats: 2, velocity: 54
  }));
  return {
    kind: "nava-composition-proposal",
    summary: "A complete sixteen-bar arrangement.",
    analysis: {
      keyAndMode: "G major", harmony: "Functional harmony.",
      melodyAndForm: "Four evolving sections.", rhythmAndPhrasing: "Varied phrasing.",
      instrumentation: "Piano, bass and strings.", tradeoffs: "Synthesized preview."
    },
    proposal: {
      bars: 16, keyRoot: 7, mode: "major", bpm: 104, melody, chords,
      tracks: [
        { id: "lead", name: "Lead melody", instrument: "piano", role: "lead", notes: melody },
        { id: "bass", name: "Bass", instrument: "bass", role: "bass", notes: bass },
        { id: "harmony", name: "Harmony", instrument: "strings", role: "harmony", notes: harmony }
      ]
    }
  };
}

test("NAVI accepts a complete sixteen-bar multi-instrument composition", () => {
  assert.deepEqual(validateNaviCompositionReply(JSON.stringify(buildSixteenBarComposition()), "4/4"), { ok: true });
});

test("NAVI validates the requested meter and rejects the obsolete four-bar contract", () => {
  const proposal = buildSixteenBarComposition("6/8");
  assert.deepEqual(validateNaviCompositionReply(JSON.stringify(proposal), "6/8"), { ok: true });
  proposal.proposal.bars = 4;
  assert.equal(validateNaviCompositionReply(JSON.stringify(proposal), "6/8").ok, false);
});

test("NAVI rejects a sixteen-bar melody without independent bass and harmony parts", () => {
  const proposal = buildSixteenBarComposition();
  proposal.proposal.tracks = proposal.proposal.tracks.slice(0, 1);
  const result = validateNaviCompositionReply(JSON.stringify(proposal), "4/4");
  assert.equal(result.ok, false);
  assert.match(result.reason, /independent instrument parts/);
});

test("only isolated graphic design plan requests receive the larger prompt budget", () => {
  assert.equal(getNaviMessageLimit({ graphicDesignPlan: true }, "graphicDesignPage"), 24000);
  assert.equal(getNaviMessageLimit({ graphicDesignPlan: true }, "homePage"), 12000);
  assert.equal(getNaviMessageLimit({ graphicDesignPlan: false }, "graphicDesignPage"), 12000);
  assert.equal(getNaviMessageLimit({}, "graphicDesignPage"), 12000);
});
