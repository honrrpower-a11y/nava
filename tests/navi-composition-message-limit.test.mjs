import test from "node:test";
import assert from "node:assert/strict";
import { getNaviMessageLimit, parseNaviGeminiResponse } from "../modules/navi.js";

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
