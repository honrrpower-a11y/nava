import test from "node:test";
import assert from "node:assert/strict";
import { getNaviMessageLimit } from "../modules/navi.js";
import { prepareNaviHistory } from "../modules/navi-memory.js";

test("ordinary NAVI messages retain the 12,000-character limit", () => {
  assert.equal(getNaviMessageLimit({}, "homePage"), 12000);
  assert.equal(getNaviMessageLimit({ videoPlan: false }, "avPage"), 12000);
});

test("only isolated video-plan requests on the video page receive the larger limit", () => {
  assert.equal(getNaviMessageLimit({ videoPlan: true }, "avPage"), 60000);
  assert.equal(getNaviMessageLimit({ videoPlan: true }, "homePage"), 12000);
  assert.equal(getNaviMessageLimit({ videoPlan: true }, "officePage"), 12000);
});

test("SEO report handoffs receive a larger limit only on the SEO page", () => {
  assert.equal(getNaviMessageLimit({ seoReport: true }, "seoPage"), 24000);
  assert.equal(getNaviMessageLimit({ seoReport: true }, "homePage"), 12000);
  assert.equal(getNaviMessageLimit({ seoReport: false }, "seoPage"), 12000);
});

test("conversation preparation preserves an SEO report above the ordinary 12,000-character cap", () => {
  const report = "گزارش سئو " + "جزئیات یافته‌ها ".repeat(1200);
  const contents = prepareNaviHistory([], report, 30000);
  assert.equal(contents[0].role, "user");
  // NAVI text sanitization trims surrounding whitespace but must not truncate the report.
  assert.equal(contents[0].parts[0].text, report.trim());
  assert.ok(contents[0].parts[0].text.length > 12000);
});

import { parseNaviGeminiResponse } from "../modules/navi.js";

test("video scene plans are carried inside NAVI's required outer JSON reply envelope", () => {
  const scenePlan = JSON.stringify({
    schema: "nava.video.scene-plan.v1",
    scenes: [{ duration: 4, images: [1], layout: "single" }]
  });
  const envelope = JSON.stringify({
    reply: scenePlan,
    officeAction: null,
    memoryProposals: []
  });
  const parsed = parseNaviGeminiResponse(envelope);
  assert.equal(parsed.reply, scenePlan);
  assert.equal(JSON.parse(parsed.reply).schema, "nava.video.scene-plan.v1");
  assert.equal(parsed.structured, true);
});

test("long structured video scene plans are not truncated before the renderer handoff", () => {
  const longCopy = "متن اختصاصی صحنه ".repeat(1500);
  const scenePlan = JSON.stringify({
    schema: "nava.video.scene-plan.v1",
    scenes: [{ duration: 8, images: [1], layout: "single", layers: [{ text: longCopy }] }]
  });
  assert.ok(scenePlan.length > 20000);
  const envelope = JSON.stringify({
    reply: scenePlan,
    officeAction: null,
    memoryProposals: []
  });
  const parsed = parseNaviGeminiResponse(envelope, { videoPlan: true });
  assert.equal(parsed.reply, scenePlan);
  assert.equal(JSON.parse(parsed.reply).schema, "nava.video.scene-plan.v1");
  assert.equal(JSON.parse(parsed.reply).scenes[0].layers[0].text, longCopy);
});

test("ordinary NAVI replies retain the existing 20,000-character cap", () => {
  const longReply = "پاسخ معمولی ".repeat(2500);
  const envelope = JSON.stringify({ reply: longReply, officeAction: null, memoryProposals: [] });
  const parsed = parseNaviGeminiResponse(envelope);
  assert.equal(parsed.reply.length, 20000);
});


test("video scene plans accept direct and nested structured payloads", () => {
  const plan = {
    schema: "nava.video.scene-plan.v1",
    scenes: [{ duration: 4, images: [], layout: "single" }]
  };
  for (const payload of [plan, { scenePlan: plan }, { reply: plan }]) {
    const parsed = parseNaviGeminiResponse(JSON.stringify(payload), { videoPlan: true });
    assert.equal(JSON.parse(parsed.reply).schema, "nava.video.scene-plan.v1");
    assert.equal(JSON.parse(parsed.reply).scenes.length, 1);
  }
});

test("video scene plans above 30,000 characters are not truncated", () => {
  const longCopy = "جزئیات کامل صحنه و توضیح گرافیکی ".repeat(1400);
  const scenePlan = JSON.stringify({
    schema: "nava.video.scene-plan.v1",
    creativeBrief: { title: "طرح", purpose: "آموزش", audience: "عمومی", keyMessage: "پیام", narrative: "روایت", visualDirection: "گرافیک", typographyDirection: "فونت", contentOutline: ["مرحله اول", "مرحله دوم"] },
    scenes: [{ duration: 8, images: [], layout: "single", layers: [{ text: longCopy }] }]
  });
  assert.ok(scenePlan.length > 30000);
  const parsed = parseNaviGeminiResponse(JSON.stringify({ reply: scenePlan }), { videoPlan: true });
  assert.equal(parsed.reply, scenePlan);
  assert.equal(JSON.parse(parsed.reply).scenes[0].layers[0].text, longCopy);
});


test("video scene plans above 50,000 characters are preserved for renderer handoff", () => {
  const longCopy = "جزئیات گرافیکی و روایت صحنه ".repeat(2600);
  const scenePlan = JSON.stringify({
    schema: "nava.video.scene-plan.v1",
    creativeBrief: { title: "طرح", purpose: "آموزش", audience: "عمومی", keyMessage: "پیام", narrative: "روایت", visualDirection: "گرافیک", typographyDirection: "فونت", contentOutline: ["مرحله اول", "مرحله دوم"] },
    scenes: [{ duration: 8, images: [], layout: "single", layers: [{ text: longCopy }] }]
  });
  assert.ok(scenePlan.length > 50000);
  assert.ok(scenePlan.length < 120000);
  const parsed = parseNaviGeminiResponse(JSON.stringify({ reply: scenePlan }), { videoPlan: true });
  assert.equal(parsed.reply, scenePlan);
});

test("video scene plans are extracted from a noisy envelope containing escaped nested JSON", () => {
  const scenePlan = JSON.stringify({
    schema: "nava.video.scene-plan.v1",
    creativeBrief: { title: "عنوان دارای \"نقل‌قول\"", purpose: "آموزش", audience: "عمومی", keyMessage: "پیام", narrative: "روایت", visualDirection: "گرافیک", typographyDirection: "فونت", contentOutline: ["مرحله اول", "مرحله دوم"] },
    scenes: [{ duration: 4, images: [], layout: "single", layers: [{ text: "متن دارای \"نقل‌قول\" و مسیر C:\\NAVA" }] }]
  });
  const noisyEnvelope = "پاسخ ساختاریافته NAVI: " + JSON.stringify({ reply: scenePlan, officeAction: null, memoryProposals: [] });
  const parsed = parseNaviGeminiResponse(noisyEnvelope, { videoPlan: true });
  assert.equal(JSON.parse(parsed.reply).schema, "nava.video.scene-plan.v1");
  assert.match(parsed.reply, /نقل‌قول/);
});

test("video generation has a larger model output budget and response timeout", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../modules/navi.js", import.meta.url), "utf8");
  assert.match(source, /maxOutputTokens: videoPlan \? 16384/);
  assert.match(source, /videoPlan \? 90000 : NAVI_GEMINI_TIMEOUT/);
});


test("video-plan client guard matches NAVI's 60,000-character request limit", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(source, /options\.videoPlan === true && finalMessage\.length > 60000/);
  assert.doesNotMatch(source, /options\.videoPlan === true && finalMessage\.length > 30000/);
});


test("direct video timeline requests receive a dedicated 24,000-character budget only on the video page", () => {
  assert.equal(getNaviMessageLimit({ directVideoTimeline: true }, "avPage"), 24000);
  assert.equal(getNaviMessageLimit({ directVideoTimeline: true }, "graphicDesignPage"), 12000);
  assert.equal(getNaviMessageLimit({ directVideoTimeline: false }, "avPage"), 12000);
});
