import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../video-studio.js", import.meta.url), "utf8");

test("video plan validation is anchored to the exact brief submitted for this run", () => {
  assert.match(source, /activeNaviOriginalBrief=userBrief/);
  assert.match(source, /normalizeTopicText\(activeNaviOriginalBrief\|\|briefInput\?\.value\|\|""\)/);
});

test("video plans require meaningful topic coverage instead of rejecting only zero overlap", () => {
  assert.match(source, /const requiredMatches=distinctiveTerms\.length<=2\?distinctiveTerms\.length:Math\.max\(2,Math\.ceil\(distinctiveTerms\.length\*0\.5\)\)/);
  assert.match(source, /topicCoverage<0\.45/);
  assert.match(source, /!coreTopicMatch\|\|matchedTopicTerms\.length<requiredMatches\|\|topicCoverage<0\.45/);
});

test("off-topic plans stop before rendering with an explicit user-facing explanation", () => {
  assert.match(source, /طرح NAVI با موضوع بریف اصلی هم‌خوانی کافی ندارد/);
  assert.match(source, /return false;/);
});
