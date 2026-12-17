import test from "node:test";
import assert from "node:assert/strict";
import { GRAPHIC_SUBJECTS, renderSubjectIllustration, subjectGalleryDocument } from "../video-engine/navi-studio/subject-graphics.js";

test("subject graphic library exposes eight explicit deterministic categories", () => {
  assert.deepEqual(GRAPHIC_SUBJECTS, ["food", "fitness", "nature", "education", "technology", "business", "science", "travel"]);
  for (const subject of GRAPHIC_SUBJECTS) {
    const a = renderSubjectIllustration(subject);
    const b = renderSubjectIllustration(subject);
    assert.equal(a.markup, b.markup);
    assert.ok(a.markup.length > 100);
    assert.ok(a.css.includes("." + subject + "-art"));
    assert.doesNotMatch(a.markup + a.css, /<svg|<path\b|<circle\b|<rect\b/i);
  }
});

test("subject gallery is Persian RTL HTML with eight semantic illustrations", () => {
  const html = subjectGalleryDocument();
  assert.match(html, /<html lang="fa" dir="rtl">/);
  for (const subject of GRAPHIC_SUBJECTS) assert.match(html, new RegExp('data-subject="' + subject + '"'));
  assert.match(html, /هویج تازه/);
  assert.match(html, /دونده در حال حرکت/);
  assert.match(html, /کوهستان/);
  assert.match(html, /کتاب باز/);
  assert.match(html, /رایانه قابل حمل/);
  assert.match(html, /نمودار رشد/);
  assert.match(html, /میکروسکوپ/);
  assert.match(html, /بالن هوای گرم/);
  assert.doesNotMatch(html, /<svg|<path\b|<circle\b|<rect\b/i);
});

test("unsupported subject types fail explicitly instead of silently falling back", () => {
  assert.throws(() => renderSubjectIllustration("unknown"), /Unsupported subject/);
});
