import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  getNaviMessageLimit,
  shouldUseNaviDirectVideoCoverageAuditContext
} from "../modules/navi.js";

test("direct video coverage audit and evidence review use an isolated structured route", async () => {
  assert.equal(shouldUseNaviDirectVideoCoverageAuditContext({ directVideoCoverageAudit: true }, "avPage"), true);
  assert.equal(shouldUseNaviDirectVideoCoverageAuditContext({ directVideoCoverageEvidenceReview: true }, "avPage"), true);
  assert.equal(shouldUseNaviDirectVideoCoverageAuditContext({ directVideoCoverageAudit: true }, "homePage"), false);
  assert.equal(shouldUseNaviDirectVideoCoverageAuditContext({ directVideoTimeline: true }, "avPage"), false);
  assert.equal(getNaviMessageLimit({ directVideoCoverageAudit: true }, "avPage"), 24000);
  assert.equal(getNaviMessageLimit({ directVideoCoverageEvidenceReview: true }, "avPage"), 24000);
});

test("coverage audit prompt requires machine-readable completeness evidence", async () => {
  const source = await readFile(new URL("../modules/navi.js", import.meta.url), "utf8");
  assert.match(source, /isDirectVideoCoverageAuditRequest/);
  assert.match(source, /requiredSteps \(آرایه رشته\)/);
  assert.match(source, /uncoveredSteps/);
  assert.match(source, /directVideoCoverageAudit: isDirectVideoCoverageAuditRequest/);
  assert.match(source, /directVideoCoverageAudit \? 8192/);
  assert.match(source, /!isDirectVideoCoverageAuditRequest/);
});
