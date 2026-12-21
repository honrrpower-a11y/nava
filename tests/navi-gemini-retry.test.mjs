import test from "node:test";
import assert from "node:assert/strict";

import {
  classifyNaviGeminiError,
  getNaviGeminiRetryDelay,
  requestGemini,
  shouldRetryNaviGeminiError,
  shouldUseNaviVideoPlanContext,
  shouldUseNaviGeminiFallback,
  getSeoStrategyOutputIssues,
  parseNaviGeminiResponse,
  buildNaviProcessReviewInstruction,
  buildNaviProcessRevisionInstruction,
  buildNaviProcessRevisionResponseSchema
} from "../modules/navi.js";

test("Gemini retries transient HTTP failures only", () => {
  for (const status of [408, 425, 429, 500, 502, 503, 504]) {
    assert.equal(shouldRetryNaviGeminiError({ httpStatus: status }), true);
  }
  for (const status of [400, 401, 403, 404, 422]) {
    assert.equal(shouldRetryNaviGeminiError({ httpStatus: status }), false);
  }
});

test("Gemini reads RetryInfo durations without truncating the provider delay", () => {
  assert.equal(getNaviGeminiRetryDelay({ retryAfter: "53s" }, 1), 53000);
  assert.equal(getNaviGeminiRetryDelay({ retryAfter: "1s" }, 1), 1000);
  assert.equal(shouldRetryNaviGeminiError({ httpStatus: 429, dailyQuotaExceeded: true }), false);
  assert.equal(classifyNaviGeminiError({ httpStatus: 429, dailyQuotaExceeded: true, quotaModel: "gemini-3.5-flash-lite" }).code, "GEMINI_DAILY_QUOTA_EXHAUSTED");
});

test("Gemini does not retry a daily quota failure on the exhausted model", async () => {
  const urls = [];
  const fetchImpl = async url => {
    urls.push(String(url));
    if (String(url).includes("gemini-3.5-flash-lite")) {
      return new Response(JSON.stringify({
        error: {
          code: 429,
          status: "RESOURCE_EXHAUSTED",
          details: [
            {
              "@type": "type.googleapis.com/google.rpc.QuotaFailure",
              violations: [{
                quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier",
                quotaMetric: "generativelanguage.googleapis.com/generate_content_free_tier_requests",
                quotaDimensions: { model: "gemini-3.5-flash-lite" },
                quotaValue: "20"
              }]
            },
            {
              "@type": "type.googleapis.com/google.rpc.RetryInfo",
              retryDelay: "53s"
            }
          ]
        }
      }), { status: 429, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({
      candidates: [{
        content: { parts: [{ text: JSON.stringify({ reply: "پاسخ از مدل جایگزین" }) }] }
      }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await requestGemini({
    apiKey: "test-key",
    systemInstruction: "Return JSON.",
    contents: [{ role: "user", parts: [{ text: "Build a video plan." }] }],
    videoPlan: true,
    fetchImpl
  });

  assert.equal(result.reply, "پاسخ از مدل جایگزین");
  assert.equal(urls.length, 2, "do not repeat a model after its daily quota is exhausted; try one alternate model");
});

test("Gemini does not retry early when RetryInfo requests a long wait", async () => {
  const urls = [];
  const fetchImpl = async url => {
    urls.push(String(url));
    if (String(url).includes("gemini-3.5-flash-lite")) {
      return new Response(JSON.stringify({
        error: {
          code: 429,
          status: "RESOURCE_EXHAUSTED",
          details: [
            {
              "@type": "type.googleapis.com/google.rpc.QuotaFailure",
              violations: [{
                quotaId: "GenerateRequestsPerMinutePerProjectPerModel-FreeTier",
                quotaMetric: "generativelanguage.googleapis.com/generate_content_free_tier_requests",
                quotaDimensions: { model: "gemini-3.5-flash-lite" },
                quotaValue: "5"
              }]
            },
            {
              "@type": "type.googleapis.com/google.rpc.RetryInfo",
              retryDelay: "53s"
            }
          ]
        }
      }), { status: 429, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({
      candidates: [{
        content: { parts: [{ text: JSON.stringify({ reply: "پاسخ از مدل جایگزین" }) }] }
      }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await requestGemini({
    apiKey: "test-key",
    systemInstruction: "Return JSON.",
    contents: [{ role: "user", parts: [{ text: "Build a video plan." }] }],
    videoPlan: true,
    fetchImpl
  });

  assert.equal(result.reply, "پاسخ از مدل جایگزین");
  assert.equal(urls.length, 2, "a 53-second provider delay must not be truncated into an early retry");
});

test("Gemini retries network and timeout failures", () => {
  assert.equal(shouldRetryNaviGeminiError(new TypeError("network")), true);
  const timeout = new Error("timeout");
  timeout.name = "AbortError";
  assert.equal(shouldRetryNaviGeminiError(timeout), true);
  assert.equal(shouldRetryNaviGeminiError(new Error("unknown")), false);
});

test("Gemini failure classification gives actionable Persian messages without raw provider details", () => {
  assert.equal(classifyNaviGeminiError({ name: "AbortError" }).code, "GEMINI_TIMEOUT");
  assert.equal(classifyNaviGeminiError({ httpStatus: 429 }).code, "GEMINI_RATE_LIMIT");
  assert.equal(classifyNaviGeminiError({ httpStatus: 503 }).code, "GEMINI_PROVIDER_UNAVAILABLE");
  assert.equal(classifyNaviGeminiError({ httpStatus: 401 }).code, "GEMINI_AUTH_CONFIG");
  assert.equal(classifyNaviGeminiError(new TypeError("secret text")).code, "GEMINI_NETWORK_ERROR");
  assert.doesNotMatch(classifyNaviGeminiError(new TypeError("secret text")).message, /secret text/);
});

test("Gemini provider 5xx failures fall back to the alternate free-tier model", async () => {
  const urls = [];
  const fetchImpl = async url => {
    urls.push(String(url));
    if (String(url).includes("gemini-3.5-flash-lite")) {
      return new Response(JSON.stringify({
        error: { status: "UNAVAILABLE", message: "temporary provider overload" }
      }), {
        status: 503,
        headers: { "Content-Type": "application/json" }
      });
    }
    return new Response(JSON.stringify({
      candidates: [{
        content: {
          parts: [{ text: JSON.stringify({ reply: "پاسخ از مدل جایگزین" }) }]
        }
      }]
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  };

  const result = await requestGemini({
    apiKey: "test-key",
    systemInstruction: "Return JSON.",
    contents: [{ role: "user", parts: [{ text: "سلام" }] }],
    fetchImpl
  });

  assert.equal(result.reply, "پاسخ از مدل جایگزین");
  assert.deepEqual(result.provider, { name: "gemini-fallback", model: "gemini-3.8-flash" });
  assert.equal(urls.length, 3, "Retry the primary model once, then try the fallback once");
  assert.equal(urls[0], urls[1]);
  assert.match(urls[2], /models\/gemini-3\.8-flash:generateContent$/);
});


test("Gemini tries the second fallback model when the first fallback is also unavailable", async () => {
  const urls = [];
  const fetchImpl = async url => {
    const value = String(url);
    urls.push(value);
    if (value.includes("gemini-3.5-flash-lite")) {
      return new Response(JSON.stringify({
        error: { status: "UNAVAILABLE", message: "primary unavailable" }
      }), { status: 503, headers: { "Content-Type": "application/json" } });
    }
    if (value.includes("gemini-3.8-flash")) {
      return new Response(JSON.stringify({
        error: { status: "UNAVAILABLE", message: "first fallback unavailable" }
      }), { status: 503, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({
      candidates: [{
        content: { parts: [{ text: JSON.stringify({ reply: "پاسخ از مدل دوم" }) }] }
      }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await requestGemini({
    apiKey: "test-key",
    systemInstruction: "Return JSON.",
    contents: [{ role: "user", parts: [{ text: "سلام" }] }],
    fetchImpl
  });

  assert.equal(result.reply, "پاسخ از مدل دوم");
  assert.equal(urls.length, 5, "the first fallback retries once before the second fallback succeeds");
  assert.match(urls[2], /models\/gemini-3\.8-flash:generateContent$/);
  assert.equal(urls[2], urls[3]);
  assert.match(urls[4], /models\/gemini-3\.5-flash:generateContent$/);
});

test("Gemini continues to the next fallback when one fallback model is unavailable", async () => {
  const urls = [];
  const fetchImpl = async url => {
    const value = String(url);
    urls.push(value);
    if (value.includes("gemini-3.5-flash-lite")) {
      return new Response(JSON.stringify({
        error: {
          code: 429,
          status: "RESOURCE_EXHAUSTED",
          details: [{
            "@type": "type.googleapis.com/google.rpc.QuotaFailure",
            violations: [{
              quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier",
              quotaDimensions: { model: "gemini-3.5-flash-lite" }
            }]
          }]
        }
      }), { status: 429, headers: { "Content-Type": "application/json" } });
    }
    if (value.includes("gemini-3.8-flash")) {
      return new Response(JSON.stringify({
        error: { code: 404, status: "NOT_FOUND", message: "model unavailable for this project" }
      }), { status: 404, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({
      candidates: [{
        content: { parts: [{ text: JSON.stringify({ reply: "پاسخ از مدل دوم" }) }] }
      }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await requestGemini({
    apiKey: "test-key",
    systemInstruction: "Return JSON.",
    contents: [{ role: "user", parts: [{ text: "Build a video plan." }] }],
    videoPlan: true,
    fetchImpl
  });

  assert.equal(result.reply, "پاسخ از مدل دوم");
  assert.equal(urls.length, 3);
  assert.match(urls[0], /models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.match(urls[1], /models\/gemini-3\.8-flash:generateContent$/);
  assert.match(urls[2], /models\/gemini-3\.5-flash:generateContent$/);
});

test("video-plan Gemini requests retain transient retries and the full fallback chain", async () => {
  const urls = [];
  const fetchImpl = async url => {
    urls.push(String(url));
    if (String(url).includes("gemini-3.5-flash-lite")) {
      return new Response(JSON.stringify({
        error: { status: "UNAVAILABLE", message: "primary unavailable" }
      }), { status: 503, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({
      candidates: [{
        content: { parts: [{ text: JSON.stringify({ reply: "طرح ویدئو" }) }] }
      }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await requestGemini({
    apiKey: "test-key",
    systemInstruction: "Return JSON.",
    contents: [{ role: "user", parts: [{ text: "Build a video plan." }] }],
    videoPlan: true,
    fetchImpl
  });

  assert.equal(result.reply, "طرح ویدئو");
  assert.equal(urls.length, 3, "video plans retry the transient primary failure once, then use the fallback model");
  assert.equal(urls[0], urls[1], "the primary model receives its configured transient retry");
  assert.match(urls[0], /models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.match(urls[2], /models\/gemini-3\.8-flash:generateContent$/);
});

test("Gemini fallback is limited to retryable upstream failures", () => {
  for (const status of [408, 425, 429, 500, 502, 503, 504]) {
    assert.equal(shouldUseNaviGeminiFallback({ httpStatus: status }), true);
  }
  for (const status of [400, 401, 403, 404]) {
    assert.equal(shouldUseNaviGeminiFallback({ httpStatus: status }), false);
  }
});

test("Gemini does not call the fallback model for a rejected request", async () => {
  const urls = [];
  const fetchImpl = async url => {
    urls.push(String(url));
    return new Response(JSON.stringify({
      error: { status: "INVALID_ARGUMENT", message: "invalid request" }
    }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  };

  await assert.rejects(
    requestGemini({
      apiKey: "test-key",
      systemInstruction: "Return JSON.",
      contents: [{ role: "user", parts: [{ text: "سلام" }] }],
      fetchImpl
    }),
    error => error.httpStatus === 400
  );
  assert.equal(urls.length, 1);
});


test("video scene-plan context is isolated only for explicit avPage requests", () => {
  assert.equal(shouldUseNaviVideoPlanContext({ videoPlan: true }, "avPage"), true);
  assert.equal(shouldUseNaviVideoPlanContext({ videoPlan: true }, "homePage"), false);
  assert.equal(shouldUseNaviVideoPlanContext({ videoPlan: false }, "avPage"), false);
  assert.equal(shouldUseNaviVideoPlanContext({}, "avPage"), false);
});

test("SEO strategy completeness validator rejects generic answers and accepts fully itemized plans", () => {
  const generic = "۱. معماری اطلاعات\\n۲. نیت جست‌وجو\\n۳. خوشه موضوعی";
  const issues = getSeoStrategyOutputIssues(generic);
  assert.ok(issues.length >= 10, "a generic overview must fail every structural requirement");

  const rows = Array.from({ length: 8 }, (_, index) => {
    const period = index < 3 ? "روزهای ۱ تا ۳۰" : index < 6 ? "روزهای ۳۱ تا ۶۰" : "روزهای ۶۱ تا ۹۰";
    return "A-" + String(index + 1).padStart(2, "0") +
      "\nبازه اجرا: " + period +
      "\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده";
  }).join("\n");
  const valid = [
    "تحلیل رقبا و شکاف بازار: C-01 رقیب مستقیم فرضی؛ C-02 رقیب محتوایی فرضی",
    "K-01 K-02 K-03 K-04",
    "P-01 P-02 P-03 P-04 P-05",
    rows,
    "صفحه اصلی → صفحه ابزارها\\nصفحه مقاله → صفحه خدمات\\nصفحه راهنما → صفحه ثبت‌نام"
  ].join("\n");
  assert.deepEqual(getSeoStrategyOutputIssues(valid), []);
});

test("requestGemini propagates the SEO strategy flag to nested reply normalization", async () => {
  const deliverable = "استراتژی کامل و اجرایی";
  const nested = JSON.stringify({ reply: deliverable, officeAction: null, navigation: null, memoryProposals: [] });
  const outer = JSON.stringify({ reply: nested, officeAction: null, navigation: null, memoryProposals: [] });
  const fetchImpl = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: outer }] } }]
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  const result = await requestGemini({
    apiKey: "test-key",
    systemInstruction: "Return JSON.",
    contents: [{ role: "user", parts: [{ text: "Build an SEO strategy." }] }],
    seoStrategy: true,
    fetchImpl
  });
  assert.equal(result.reply, deliverable);
});

test("SEO strategy parser unwraps a nested NAVI JSON reply before completeness validation", () => {
  const nestedEnvelope = JSON.stringify({ reply: "تحلیل رقبا و شکاف بازار: C-01 رقیب مستقیم فرضی؛ C-02 رقیب محتوایی فرضی\nK-01 K-02 K-03 K-04\nP-01 P-02 P-03 P-04 P-05\nA-01\nبازه اجرا: روزهای ۱ تا ۳۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-02\nبازه اجرا: روزهای ۱ تا ۳۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-03\nبازه اجرا: روزهای ۱ تا ۳۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-04\nبازه اجرا: روزهای ۳۱ تا ۶۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-05\nبازه اجرا: روزهای ۳۱ تا ۶۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-06\nبازه اجرا: روزهای ۳۱ تا ۶۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-07\nبازه اجرا: روزهای ۶۱ تا ۹۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-08\nبازه اجرا: روزهای ۶۱ تا ۹۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nصفحه اصلی → صفحه ابزارها\nصفحه مقاله → صفحه خدمات\nصفحه راهنما → صفحه ثبت‌نام", officeAction: null, navigation: null, memoryProposals: [] });
  const outerEnvelope = JSON.stringify({ reply: nestedEnvelope, officeAction: null, navigation: null, memoryProposals: [] });
  const parsed = parseNaviGeminiResponse(outerEnvelope, { seoStrategy: true });
  assert.equal(parsed.reply, "تحلیل رقبا و شکاف بازار: C-01 رقیب مستقیم فرضی؛ C-02 رقیب محتوایی فرضی\nK-01 K-02 K-03 K-04\nP-01 P-02 P-03 P-04 P-05\nA-01\nبازه اجرا: روزهای ۱ تا ۳۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-02\nبازه اجرا: روزهای ۱ تا ۳۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-03\nبازه اجرا: روزهای ۱ تا ۳۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-04\nبازه اجرا: روزهای ۳۱ تا ۶۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-05\nبازه اجرا: روزهای ۳۱ تا ۶۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-06\nبازه اجرا: روزهای ۳۱ تا ۶۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-07\nبازه اجرا: روزهای ۶۱ تا ۹۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nA-08\nبازه اجرا: روزهای ۶۱ تا ۹۰\nمسئول: متخصص سئو\nپیش‌نیاز: دسترسی سایت\nخروجی قابل تحویل: سند اجرایی\nمعیار پذیرش: تأیید مالک\nKPI: شاخص ثبت‌شده\nوضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده\nصفحه اصلی → صفحه ابزارها\nصفحه مقاله → صفحه خدمات\nصفحه راهنما → صفحه ثبت‌نام");
  assert.deepEqual(getSeoStrategyOutputIssues(parsed.reply), []);
});

test("SEO strategy requests receive the larger output token budget", async () => {
  let payload;
  const fetchImpl = async (_url, init) => {
    payload = JSON.parse(init.body);
    return new Response(JSON.stringify({
      candidates: [{
        content: { parts: [{ text: JSON.stringify({ reply: "ok" }) }] }
      }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  await requestGemini({
    apiKey: "test-key",
    systemInstruction: "Return JSON.",
    contents: [{ role: "user", parts: [{ text: "SEO strategy" }] }],
    seoStrategy: true,
    fetchImpl
  });
  assert.equal(payload.generationConfig.maxOutputTokens, 8192);
});

test("SEO strategy validator accepts a focused eight-action supplement appended to a valid strategy", () => {
  const base = [
    "تحلیل رقبا و شکاف بازار: C-01 و C-02",
    "K-01 K-02 K-03 K-04",
    "P-01 P-02 P-03 P-04 P-05",
    "لینک داخلی: صفحه الف → صفحه ب؛ صفحه ب → صفحه ج؛ صفحه ج → صفحه د"
  ].join("\n");
  const periods = ["روزهای 1 تا 30", "روزهای 1 تا 30", "روزهای 31 تا 60", "روزهای 31 تا 60", "روزهای 31 تا 60", "روزهای 61 تا 90", "روزهای 61 تا 90", "روزهای 61 تا 90"];
  const actions = periods.map((period, index) => [
    `A-${String(index + 1).padStart(2, "0")} اقدام اجرایی ${index + 1}`,
    `بازه اجرا: ${period}`,
    "صفحه هدف: صفحه فرود مرتبط",
    "مسئول: مدیر سئو",
    "پیش‌نیاز: تأیید محتوای صفحه",
    "خروجی قابل تحویل: نسخه آماده انتشار",
    "معیار پذیرش: بررسی فنی و محتوایی موفق",
    "KPI: رشد کلیک ارگانیک",
    "وضعیت اجرا: نیازمند اقدام مالک/توسعه‌دهنده",
    "اولویت: P1"
  ].join("\n")).join("\n");
  assert.deepEqual(getSeoStrategyOutputIssues(base + "\n" + actions), []);
});

test("SEO strategy action supplement is attempted before the full-document rewrite", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../modules/navi.js", import.meta.url), "utf8");
  assert.match(source, /SEO ACTION SUPPLEMENT/);
  assert.match(source, /actionSupplement/);
  assert.match(source, /SEO strategy action supplement passed completeness validation/);
});

test("SEO strategy parser preserves structured roadmap data from nested JSON envelopes", () => {
  const periods = ["روزهای ۱ تا ۳۰", "روزهای ۱ تا ۳۰", "روزهای ۳۱ تا ۶۰", "روزهای ۳۱ تا ۶۰", "روزهای ۳۱ تا ۶۰", "روزهای ۶۱ تا ۹۰", "روزهای ۶۱ تا ۹۰", "روزهای ۶۱ تا ۹۰"];
  const roadmap = {
    competitors: [{ id: "C-01" }, { id: "C-02" }],
    keywordClusters: ["K-01", "K-02", "K-03", "K-04"].map(id => ({ id })),
    pageTargets: ["P-01", "P-02", "P-03", "P-04", "P-05"].map(id => ({ id })),
    internalLinks: [
      { source: "صفحه خانه", target: "صفحه محتوا" },
      { source: "صفحه محتوا", target: "صفحه برند" },
      { source: "صفحه برند", target: "صفحه لوگو" }
    ],
    actions: periods.map((period, index) => ({
      id: `A-${String(index + 1).padStart(2, "0")}`,
      title: `اقدام ${index + 1}`,
      period,
      target: "صفحه فرود مرتبط",
      priority: "P1",
      owner: "مدیر سئو",
      prerequisite: "تأیید بریف",
      deliverable: "نسخه آماده انتشار",
      acceptance: "بررسی موفق",
      kpi: "رشد کلیک ارگانیک",
      status: "نیازمند اقدام مالک/توسعه‌دهنده"
    }))
  };
  const nested = JSON.stringify({ reply: "خلاصه استراتژی سئو", SEO_ROADMAP_JSON: roadmap });
  const parsed = parseNaviGeminiResponse(JSON.stringify({ reply: nested }), { seoStrategy: true });
  assert.match(parsed.reply, /SEO_ROADMAP_JSON/);
  assert.deepEqual(getSeoStrategyOutputIssues(parsed.reply), []);
});


test("NAVI uses OpenRouter after Gemini quota is exhausted across the fallback models", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const target = String(url);
    calls.push({ target, init });
    if (target.includes("generativelanguage.googleapis.com")) {
      return new Response(JSON.stringify({
        error: {
          code: 429,
          status: "RESOURCE_EXHAUSTED",
          details: [{
            "@type": "type.googleapis.com/google.rpc.QuotaFailure",
            violations: [{
              quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier",
              quotaDimensions: { model: "gemini-exhausted" }
            }]
          }]
        }
      }), { status: 429, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ reply: "پاسخ از OpenRouter" }) } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await requestGemini({
    apiKey: "gemini-test-key",
    openRouterApiKey: "openrouter-test-key",
    openRouterModel: "openrouter/free",
    systemInstruction: "Return a JSON object with reply.",
    contents: [{ role: "user", parts: [{ text: "سلام" }] }],
    fetchImpl
  });

  assert.equal(result.reply, "پاسخ از OpenRouter");
  assert.deepEqual(result.provider, { name: "openrouter", model: "openrouter/free" });
  assert.equal(calls.length, 4, "primary Gemini, two Gemini fallback models, then OpenRouter");
  assert.ok(calls[3].target.includes("openrouter.ai/api/v1/chat/completions"));
  assert.equal(calls[3].init.headers.Authorization, "Bearer openrouter-test-key");
  assert.equal(JSON.parse(calls[3].init.body).model, "openrouter/free");
});

test("NAVI can use OpenRouter directly when no Gemini key is configured", async () => {
  let payload;
  const fetchImpl = async (url, init) => {
    assert.match(String(url), /openrouter\.ai\/api\/v1\/chat\/completions$/);
    payload = JSON.parse(init.body);
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ reply: "پاسخ مستقیم جایگزین" }) } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await requestGemini({
    openRouterApiKey: "openrouter-test-key",
    systemInstruction: "Return JSON.",
    contents: [{ role: "user", parts: [{ text: "سلام" }] }],
    fetchImpl
  });

  assert.equal(result.reply, "پاسخ مستقیم جایگزین");
  assert.deepEqual(result.provider, { name: "openrouter", model: "openrouter/free" });
  assert.equal(payload.model, "openrouter/free");
  assert.equal(payload.messages[0].role, "system");
  assert.equal(payload.messages[1].content[0].text, "سلام");
});

test("isolated graphic tests bypass Gemini and use the configured OpenRouter model directly", async () => {
  const urls = [];
  let payload;
  const plan = {
    schema: "nava.video.scene-plan.v1",
    scenes: [{
      id: "graphic-test",
      graphicElements: [{
        type: "path", x: 10, y: 10, width: 80, height: 80,
        color: "#2563eb", opacity: 1, filled: true, rotation: 0,
        commands: [{ op: "M", x: -0.8, y: -0.8 }, { op: "L", x: 0.8, y: 0.8 }]
      }]
    }]
  };
  const fetchImpl = async (url, init) => {
    urls.push(String(url));
    payload = JSON.parse(init.body);
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(plan) } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await requestGemini({
    apiKey: "gemini-key-must-not-be-used",
    openRouterApiKey: "openrouter-test-key",
    openRouterModel: "openrouter/free",
    systemInstruction: "Return one Canvas scene plan.",
    contents: [{ role: "user", parts: [{ text: "Draw a book." }] }],
    videoPlan: true,
    graphicTest: true,
    fetchImpl
  });

  assert.deepEqual(urls, ["https://openrouter.ai/api/v1/chat/completions"]);
  assert.equal(payload.model, "openrouter/free");
  assert.equal(payload.max_tokens, 12000);
  assert.deepEqual(payload.reasoning, { enabled: false });
  assert.equal(JSON.parse(result.reply).schema, "nava.video.scene-plan.v1");
  assert.deepEqual(result.provider, { name: "openrouter", model: "openrouter/free" });
});

test("isolated graphic test disables NVIDIA Nemotron thinking to preserve visible JSON output", async () => {
  let payload;
  const plan = {
    schema: "nava.video.scene-plan.v1",
    scenes: [{ id: "book", graphicElements: [{ type: "path", commands: [{ op: "M", x: 0, y: 0 }, { op: "L", x: 1, y: 1 }] }] }]
  };
  const fetchImpl = async (_url, init) => {
    payload = JSON.parse(init.body);
    return new Response(JSON.stringify({
      model: "nvidia/nemotron-3.5-lightning:free",
      choices: [{ finish_reason: "stop", message: { content: JSON.stringify(plan) } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const result = await requestGemini({
    openRouterApiKey: "openrouter-test-key",
    openRouterModel: "nvidia/nemotron-3.5-lightning:free",
    systemInstruction: "Return one Canvas scene plan.",
    contents: [{ role: "user", parts: [{ text: "Draw a book." }] }],
    videoPlan: true,
    graphicTest: true,
    fetchImpl
  });
  assert.equal(JSON.parse(result.reply).schema, "nava.video.scene-plan.v1");
  assert.deepEqual(payload.reasoning, { enabled: false });
  assert.equal(payload.provider, undefined);
  assert.equal(payload.max_tokens, 12000);
});

test("OpenRouter length failures are classified as exhausted reasoning budget, not access configuration", () => {
  const result = classifyNaviGeminiError({
    provider: "openrouter",
    providerFinishReason: "length"
  });
  assert.equal(result.code, "OPENROUTER_REASONING_BUDGET");
  assert.match(result.message, /نشانه خرابی کلید/);
});

test("isolated graphic test reports OpenRouter empty-output diagnostics", async () => {
  let payload;
  const fetchImpl = async (_url, init) => {
    payload = JSON.parse(init.body);
    return new Response(JSON.stringify({
      id: "gen-empty-output",
      model: "provider/reasoning-model:free",
      provider: "Example Provider",
      choices: [{
        finish_reason: "length",
        message: { role: "assistant", content: "", reasoning: "internal reasoning omitted" }
      }],
      usage: {
        completion_tokens: 12000,
        completion_tokens_details: { reasoning_tokens: 11998 }
      }
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  await assert.rejects(
    requestGemini({
      openRouterApiKey: "openrouter-test-key",
      openRouterModel: "openrouter/free",
      systemInstruction: "Return one Canvas scene plan.",
      contents: [{ role: "user", parts: [{ text: "Draw a book." }] }],
      videoPlan: true,
      graphicTest: true,
      fetchImpl
    }),
    error => {
      assert.equal(error.provider, "openrouter");
      assert.equal(error.providerModel, "provider/reasoning-model:free");
      assert.equal(error.providerName, "Example Provider");
      assert.equal(error.providerFinishReason, "length");
      assert.equal(error.providerCompletionTokens, 12000);
      assert.equal(error.providerReasoningTokens, 11998);
      assert.equal(error.providerRequestId, "gen-empty-output");
      assert.match(error.providerMessage, /استدلال/);
      return true;
    }
  );
  assert.equal(payload.max_tokens, 12000);
  assert.deepEqual(payload.reasoning, { enabled: false });
});

test("isolated graphic test retries one transient non-JSON gateway failure", async () => {
  let calls = 0;
  const plan = {
    schema: "nava.video.scene-plan.v1",
    scenes: [{ id: "book", graphicElements: [{ type: "path", x: 0, y: 0, width: 100, height: 100, color: "#2563eb", commands: [{ op: "M", x: 0, y: 0 }, { op: "L", x: 1, y: 1 }] }] }]
  };
  const fetchImpl = async () => {
    calls += 1;
    if (calls === 1) return new Response("<html>temporary gateway error</html>", {
      status: 502,
      headers: { "Content-Type": "text/html" }
    });
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(plan) } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const result = await requestGemini({
    openRouterApiKey: "openrouter-test-key",
    openRouterModel: "openrouter/free",
    systemInstruction: "Return one Canvas scene plan.",
    contents: [{ role: "user", parts: [{ text: "Draw a book." }] }],
    videoPlan: true,
    graphicTest: true,
    fetchImpl
  });
  assert.equal(calls, 2);
  assert.equal(JSON.parse(result.reply).schema, "nava.video.scene-plan.v1");
});

test("isolated graphic test captures response stream read failure details and retries once", async () => {
  let calls = 0;
  const plan = {
    schema: "nava.video.scene-plan.v1",
    scenes: [{ id: "book", graphicElements: [{ type: "path", x: 0, y: 0, width: 100, height: 100, color: "#2563eb", commands: [{ op: "M", x: 0, y: 0 }, { op: "L", x: 1, y: 1 }] }] }]
  };
  const fetchImpl = async () => {
    calls += 1;
    if (calls === 1) {
      const stream = new ReadableStream({ start(controller) { controller.error(new TypeError("terminated")); } });
      return new Response(stream, {
        status: 200,
        headers: { "Content-Type": "application/json", "x-generation-id": "gen-stream-failure" }
      });
    }
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(plan) } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const result = await requestGemini({
    openRouterApiKey: "openrouter-test-key",
    openRouterModel: "openrouter/free",
    systemInstruction: "Return one Canvas scene plan.",
    contents: [{ role: "user", parts: [{ text: "Draw a book." }] }],
    videoPlan: true,
    graphicTest: true,
    fetchImpl
  });
  assert.equal(calls, 2);
  assert.equal(JSON.parse(result.reply).schema, "nava.video.scene-plan.v1");
});

test("isolated graphic test exposes the actual OpenRouter response stream read error", async () => {
  const fetchImpl = async () => {
    const stream = new ReadableStream({ start(controller) { controller.error(new TypeError("upstream stream terminated")); } });
    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "x-generation-id": "gen-stream-failure"
      }
    });
  };
  await assert.rejects(
    requestGemini({
      openRouterApiKey: "openrouter-test-key",
      openRouterModel: "openrouter/free",
      systemInstruction: "Return one Canvas scene plan.",
      contents: [{ role: "user", parts: [{ text: "Draw a book." }] }],
      videoPlan: true,
      graphicTest: true,
      fetchImpl
    }),
    error => {
      assert.equal(error.providerCode, "UNREADABLE_RESPONSE_BODY");
      assert.equal(error.httpStatus, 200);
      assert.equal(error.providerReadErrorName, "TypeError");
      assert.match(error.providerReadErrorMessage, /upstream stream terminated/);
      assert.equal(error.providerResponseFormat, "application/json");
      assert.equal(error.providerRequestId, "gen-stream-failure");
      assert.equal(error.retryable, true);
      const classified = classifyNaviGeminiError(error);
      assert.match(classified.message, /upstream stream terminated/);
      return true;
    }
  );
});

test("isolated graphic test preserves HTTP status when OpenRouter returns non-JSON", async () => {
  const fetchImpl = async () => new Response("<html>gateway unavailable</html>", {
    status: 502,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "x-request-id": "gateway-request-502"
    }
  });
  await assert.rejects(
    requestGemini({
      openRouterApiKey: "openrouter-test-key",
      openRouterModel: "openrouter/free",
      systemInstruction: "Return one Canvas scene plan.",
      contents: [{ role: "user", parts: [{ text: "Draw a book." }] }],
      videoPlan: true,
      graphicTest: true,
      fetchImpl
    }),
    error => {
      assert.equal(error.provider, "openrouter");
      assert.equal(error.httpStatus, 502);
      assert.equal(error.providerCode, "NON_JSON_RESPONSE");
      assert.equal(error.providerResponseFormat, "text/html; charset=utf-8");
      assert.equal(error.providerRequestId, "gateway-request-502");
      const classified = classifyNaviGeminiError(error);
      assert.equal(classified.code, "OPENROUTER_INVALID_RESPONSE");
      assert.match(classified.message, /HTTP 502/);
      assert.match(classified.message, /خرابی کلید/);
      return true;
    }
  );
});

test("isolated graphic test fails clearly when OpenRouter is not configured", async () => {
  let called = false;
  await assert.rejects(
    requestGemini({
      apiKey: "gemini-key-must-not-be-used",
      systemInstruction: "Return JSON.",
      contents: [{ role: "user", parts: [{ text: "Draw a book." }] }],
      videoPlan: true,
      graphicTest: true,
      fetchImpl: async () => { called = true; throw new Error("should not be called"); }
    }),
    /OpenRouter is required for the isolated NAVI graphic test/
  );
  assert.equal(called, false);
});

test("OpenRouter fallback preserves structured video plans and attached image parts", async () => {
  let payload;
  const plan = {
    schema: "nava.video.scene-plan.v1",
    creativeBrief: { title: "Test plan" },
    scenes: [{ id: "scene-1" }]
  };
  const fetchImpl = async (_url, init) => {
    payload = JSON.parse(init.body);
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ reply: JSON.stringify(plan) }) } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const result = await requestGemini({
    openRouterApiKey: "openrouter-test-key",
    videoPlan: true,
    systemInstruction: "Return a scene plan.",
    contents: [{
      role: "user",
      parts: [
        { text: "Design a scene." },
        { inlineData: { mimeType: "image/jpeg", data: "aGVsbG8=" } }
      ]
    }],
    fetchImpl
  });

  assert.equal(JSON.parse(result.reply).schema, "nava.video.scene-plan.v1");
  const userContent = payload.messages[1].content;
  assert.equal(userContent[0].text, "Design a scene.");
  assert.equal(userContent[1].image_url.url, "data:image/jpeg;base64,aGVsbG8=");
  assert.equal(payload.max_tokens, 16384);
});


test("NAVI uses Groq as a text-only fallback when Gemini and OpenRouter are unavailable", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ reply: "پاسخ از Groq" }) } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const result = await requestGemini({
    groqApiKey: "groq-test-key",
    groqModel: "openai/gpt-oss-120b",
    systemInstruction: "Return JSON.",
    contents: [{ role: "user", parts: [{ text: "سلام" }] }],
    fetchImpl
  });
  assert.equal(result.reply, "پاسخ از Groq");
  assert.deepEqual(result.provider, { name: "groq", model: "openai/gpt-oss-120b" });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /api\.groq\.com\/openai\/v1\/chat\/completions$/);
  assert.equal(calls[0].body.model, "openai/gpt-oss-120b");
  assert.equal(calls[0].body.reasoning_effort, "low");
  assert.equal(calls[0].body.include_reasoning, false);
  assert.equal(calls[0].body.messages[1].content[0].text, "سلام");
});

test("NAVI never sends image inputs to the unverified Groq text fallback", async () => {
  let groqCalled = false;
  const fetchImpl = async (url) => {
    if (String(url).includes("api.groq.com")) {
      groqCalled = true;
      throw new Error("Groq must not receive image input");
    }
    return new Response(JSON.stringify({
      error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "provider unavailable" }
    }), { status: 429, headers: { "Content-Type": "application/json" } });
  };
  await assert.rejects(
    requestGemini({
      openRouterApiKey: "openrouter-test-key",
      groqApiKey: "groq-test-key",
      groqVisionModel: "",
      groqModel: "openai/gpt-oss-120b",
      systemInstruction: "Return JSON.",
      contents: [{
        role: "user",
        parts: [
          { text: "این تصویر را تحلیل کن." },
          { inlineData: { mimeType: "image/jpeg", data: "aGVsbG8=" } }
        ]
      }],
      fetchImpl
    }),
    error => {
      assert.equal(error.provider, "openrouter");
      assert.equal(error.httpStatus, 429);
      return true;
    }
  );
  assert.equal(groqCalled, false);
});

test("NAVI reports when Groq is the only configured provider but the request contains an image", async () => {
  let called = false;
  await assert.rejects(
    requestGemini({
      groqApiKey: "groq-test-key",
      groqVisionModel: "",
      systemInstruction: "Return JSON.",
      contents: [{
        role: "user",
        parts: [
          { text: "این تصویر را تحلیل کن." },
          { inlineData: { mimeType: "image/jpeg", data: "aGVsbG8=" } }
        ]
      }],
      fetchImpl: async () => { called = true; throw new Error("No provider should be called"); }
    }),
    /درخواست شامل تصویر است، اما هیچ مسیر جایگزین/
  );
  assert.equal(called, false);
});

const visionParts = [
  { text: "تصویر را بررسی کن" },
  { inlineData: { mimeType: "image/jpeg", data: "aGVsbG8=" } }
];
const providerReply = value => new Response(JSON.stringify({
  choices: [{ message: { content: JSON.stringify(value) }, finish_reason: "stop" }]
}), { status: 200, headers: { "Content-Type": "application/json" } });
const quotaReply = () => new Response(JSON.stringify({
  error: { code: 429, message: "Quota unavailable", status: "RESOURCE_EXHAUSTED",
    details: [{ "@type": "type.googleapis.com/google.rpc.QuotaFailure", violations: [{ quotaId: "GenerateRequestsPerDay" }] }] }
}), { status: 429, headers: { "Content-Type": "application/json" } });

test("Groq uses the verified Qwen vision model after OpenRouter quota failure", async () => {
  const calls = [];
  const result = await requestGemini({
    openRouterApiKey: "openrouter-test", groqApiKey: "groq-test",
    systemInstruction: "Return JSON", contents: [{role:"user", parts: visionParts}],
    fetchImpl: async (url, init) => {
      const body = JSON.parse(init.body);
      calls.push({url: String(url), body});
      return String(url).includes("openrouter") ? quotaReply() : providerReply({reply:"تحلیل تصویر"});
    }
  });
  assert.equal(result.reply, "تحلیل تصویر");
  assert.deepEqual(result.provider, {name:"groq",model:"qwen/qwen3.8-27b"});
  assert.equal(calls.length, 2);
  assert.equal(calls[1].body.model, "qwen/qwen3.8-27b");
  assert.equal(calls[1].body.reasoning_effort, "none");
  assert.equal(calls[1].body.messages[1].content[1].image_url.url, "data:image/jpeg;base64,aGVsbG8=");
});

test("Groq vision is reachable with only the Groq key and preserves all three images", async () => {
  let payload;
  const result = await requestGemini({
    groqApiKey: "groq-test",
    systemInstruction: "Return JSON", contents: [{role:"user", parts:[visionParts[0], ...Array(3).fill(visionParts[1])]}],
    fetchImpl: async (_url, init) => {
      payload=JSON.parse(init.body); return providerReply({reply:"سه تصویر"});
    }
  });
  assert.equal(result.provider.model,"qwen/qwen3.8-27b");
  assert.equal(payload.messages[1].content.filter(p=>p.type==="image_url").length,3);
});

test("Groq rejects more than three images without dropping them or sending a request", async () => {
  let calls=0;
  await assert.rejects(requestGemini({
    groqApiKey:"groq-test", systemInstruction:"Return JSON",
    contents:[{role:"user",parts:[visionParts[0],...Array(4).fill(visionParts[1])]}],
    fetchImpl:async()=>{calls++;throw new Error("unexpected request");}
  }), error => classifyNaviGeminiError(error).code === "GROQ_VISION_IMAGE_LIMIT");
  assert.equal(calls,0);
});

test("Unapproved Groq vision model is not used for image inputs", async () => {
  let calls=0;
  await assert.rejects(requestGemini({
    groqApiKey:"groq-test", groqVisionModel:"openai/gpt-oss-120b", systemInstruction:"Return JSON",
    contents:[{role:"user",parts:visionParts}],
    fetchImpl:async()=>{calls++;throw new Error("unexpected request");}
  }), error=>classifyNaviGeminiError(error).code==="GROQ_VISION_MODEL_UNAVAILABLE");
  assert.equal(calls,0);
});

test("Production storyboard uses Gemini first and preserves a direct JSON plan", async () => {
  const story={schema:"nava.visual.storyboard.v1",title:"آشپز",continuity:"same chef",scenes:[{id:"scene-1"}]};
  const calls=[];
  const result=await requestGemini({
    apiKey:"gemini-test",openRouterApiKey:"or-test",groqApiKey:"groq-test",
    graphicDesignPlan:true, systemInstruction:"Return JSON",contents:[{role:"user",parts:[{text:"Outline"}]}],
    fetchImpl:async(url,init)=>{
      calls.push({url:String(url),body:JSON.parse(init.body)});
      return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(story)}]}}]}));
    }
  });
  assert.equal(calls.length,1);
  assert.match(calls[0].url,/generativelanguage/);
  assert.equal(calls[0].body.generationConfig.maxOutputTokens,12000);
  assert.deepEqual(JSON.parse(result.reply),story);
});

test("Production storyboard falls through Gemini and OpenRouter to Groq with the design token budget", async () => {
  const calls=[];
  const repair={scene:{id:"scene-1",title:"صحنه",action:"کنش",visualPrompt:"آشپز در آشپزخانه"}};
  const result=await requestGemini({
    apiKey:"gemini-test",openRouterApiKey:"or-test",groqApiKey:"groq-test",
    graphicDesignPlan:true, systemInstruction:"Return JSON",contents:[{role:"user",parts:[{text:"Repair scene"}]}],
    fetchImpl:async(url,init)=>{
      calls.push({url:String(url),body:JSON.parse(init.body)});
      return String(url).includes("api.groq.com") ? providerReply(repair) : quotaReply();
    }
  });
  assert.equal(result.provider.model,"openai/gpt-oss-120b");
  assert.deepEqual(JSON.parse(result.reply),repair);
  const openRouter=calls.find(item=>item.url.includes("openrouter"));
  assert.ok(openRouter);
  assert.equal(openRouter.body.max_tokens,12000);
  assert.equal(openRouter.body.reasoning.enabled,false);
  assert.equal(calls.at(-1).body.max_completion_tokens,12000);
});

test("Full provider fallback selects Groq vision and preserves image parts", async () => {
  const calls=[];
  const result=await requestGemini({
    apiKey:"gemini-test",openRouterApiKey:"or-test",groqApiKey:"groq-test",
    systemInstruction:"Return JSON",contents:[{role:"user",parts:visionParts}],
    fetchImpl:async(url,init)=>{
      calls.push({url:String(url),body:JSON.parse(init.body)});
      return String(url).includes("api.groq.com") ? providerReply({reply:"Vision"}) : quotaReply();
    }
  });
  assert.equal(result.provider.model,"qwen/qwen3.8-27b");
  assert.ok(calls.some(item=>item.url.includes("openrouter")));
  assert.equal(calls.at(-1).body.messages[1].content[1].type,"image_url");
});

test("Groq requests JSON mode for all structured storyboard and process tasks and hides GPT-OSS reasoning", async () => {
  const calls = [];
  const result = await requestGemini({
    groqApiKey: "groq-test",
    graphicDesignPlan: true,
    systemInstruction: "Return a structured storyboard.",
    contents: [{ role: "user", parts: [{ text: "Build a storyboard" }] }],
    fetchImpl: async (_url, init) => {
      const body = JSON.parse(init.body);
      calls.push(body);
      return providerReply({ schema: "nava.visual.storyboard.v1", scenes: [] });
    }
  });
  assert.equal(result.provider.model, "openai/gpt-oss-120b");
  assert.deepEqual(calls[0].response_format, { type: "json_object" });
  assert.equal(calls[0].reasoning_effort, "low");
  assert.equal(calls[0].include_reasoning, false);
});

test("Groq rejects malformed envelopes and reports empty structured output precisely", async () => {
  const common = {
    groqApiKey: "groq-test",
    graphicDesignPlan: true,
    systemInstruction: "Return JSON",
    contents: [{ role: "user", parts: [{ text: "Design" }] }]
  };
  await assert.rejects(requestGemini({
    ...common,
    fetchImpl: async () => new Response("<html>gateway error</html>", {
      status: 200, headers: { "Content-Type": "text/html" }
    })
  }), error => classifyNaviGeminiError(error).code === "GROQ_INVALID_RESPONSE");
  await assert.rejects(requestGemini({
    ...common,
    fetchImpl: async () => new Response(JSON.stringify({ choices: [{ message: { content: "" }, finish_reason: "stop" }] }), { status: 200 })
  }), error => classifyNaviGeminiError(error).code === "GROQ_EMPTY_RESPONSE");
});

test("Groq identifies its own quota and incomplete design errors", async () => {
  const common={groqApiKey:"groq-test",graphicDesignPlan:true,systemInstruction:"Return JSON",
    contents:[{role:"user",parts:[{text:"Design"}]}]};
  await assert.rejects(requestGemini({...common,fetchImpl:async()=>quotaReply()}),
    error=>classifyNaviGeminiError(error).code==="GROQ_RATE_LIMIT");
  await assert.rejects(requestGemini({...common,fetchImpl:async()=>new Response(JSON.stringify({
    choices:[{message:{content:"{\"schema\":"},finish_reason:"length"}]
  }))}),error=>classifyNaviGeminiError(error).code==="GROQ_OUTPUT_TRUNCATED");
});

test("Groq retries one transient server failure but never retries a rate limit", async () => {
  const common={groqApiKey:"groq-test",graphicDesignPlan:true,systemInstruction:"Return JSON",
    contents:[{role:"user",parts:[{text:"Design"}]}]};
  let calls=0;
  const result=await requestGemini({...common,fetchImpl:async()=>{
    calls+=1;
    if(calls===1)return new Response(JSON.stringify({error:{message:"temporary overload"}}),{status:503});
    return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({schema:"nava.visual.scene-plan.v1"})},finish_reason:"stop"}]}));
  }});
  assert.equal(calls,2);
  assert.match(result.reply,/nava\.visual\.scene-plan\.v1/);

  calls=0;
  await assert.rejects(requestGemini({...common,fetchImpl:async()=>{calls+=1;return quotaReply();}}),
    error=>classifyNaviGeminiError(error).code==="GROQ_RATE_LIMIT");
  assert.equal(calls,1);
});

test("Groq classifies upstream 5xx failures separately from request configuration errors", () => {
  assert.equal(classifyNaviGeminiError({provider:"groq",httpStatus:503}).code,"GROQ_PROVIDER_UNAVAILABLE");
  assert.equal(classifyNaviGeminiError({provider:"groq",httpStatus:422}).code,"GROQ_REQUEST_CONFIG");
});

test("Groq retries one transient server failure but never retries a rate limit", async () => {
  const common={groqApiKey:"groq-test",graphicDesignPlan:true,systemInstruction:"Return JSON",
    contents:[{role:"user",parts:[{text:"Design"}]}]};
  let calls=0;
  const result=await requestGemini({...common,fetchImpl:async()=>{
    calls+=1;
    if(calls===1)return new Response(JSON.stringify({error:{message:"temporary overload"}}),{status:503});
    return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({schema:"nava.visual.scene-plan.v1"})},finish_reason:"stop"}]}));
  }});
  assert.equal(calls,2);
  assert.match(result.reply,/nava\.visual\.scene-plan\.v1/);

  calls=0;
  await assert.rejects(requestGemini({...common,fetchImpl:async()=>{calls+=1;return quotaReply();}}),
    error=>classifyNaviGeminiError(error).code==="GROQ_RATE_LIMIT");
  assert.equal(calls,1);
});

test("Groq classifies upstream 5xx failures separately from request configuration errors", () => {
  assert.equal(classifyNaviGeminiError({provider:"groq",httpStatus:503}).code,"GROQ_PROVIDER_UNAVAILABLE");
  assert.equal(classifyNaviGeminiError({provider:"groq",httpStatus:422}).code,"GROQ_REQUEST_CONFIG");
});

test("NAVI process review uses the exact Gemini response schema only for that stage", async () => {
  const review = { schema: "nava.visual.spatial-review.v1", verdict: "revise", issues: ["سطح پشتیبان مشخص نشده است."] };
  const bodies = [];
  const fetchImpl = async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(review) }] } }] }), { status: 200 });
  };
  const opts = {
    apiKey: "test-key", systemInstruction: buildNaviProcessReviewInstruction(),
    contents: [{ role: "user", parts: [{ text: "NAVI_PROCESS_REVIEW: review" }] }],
    graphicDesignPlan: true, fetchImpl
  };
  const result = await requestGemini({ ...opts, processReview: true });
  assert.deepEqual(JSON.parse(result.reply), review);
  assert.equal(bodies[0].generationConfig.responseMimeType, "application/json");
  assert.deepEqual(bodies[0].generationConfig.responseSchema.required, ["schema", "verdict", "issues"]);
  assert.deepEqual(bodies[0].generationConfig.responseSchema.properties.verdict.enum, ["pass", "revise"]);
  assert.match(bodies[0].systemInstruction.parts[0].text, /not the general chat assistant/);
  await requestGemini(opts);
  assert.equal(bodies[1].generationConfig.responseSchema, undefined);
});

test("Groq and OpenRouter receive JSON mode for storyboard base-map requests", async () => {
  const calls=[];
  await requestGemini({
    groqApiKey:"groq-test",
    contents:[{role:"user",parts:[{text:"schema=nava.visual.scene-plan.v1"}]}],
    fetchImpl:async(url,init)=>{
      calls.push({url:String(url),body:JSON.parse(init.body)});
      return providerReply({reply:"{}"});
    }
  });
  assert.equal(calls.length,1);
  assert.ok(calls[0].url.includes("api.groq.com"));
  assert.deepEqual(calls[0].body.response_format,{type:"json_object"});
});

test("Gemini constrains storyboard base-map requests to the visual scene-plan JSON schema", async () => {
  const { buildNaviVisualScenePlanResponseSchema } = await import("../modules/navi.js");
  const bodies=[];
  const plan={
    schema:"nava.visual.scene-plan.v1",subject:"پخت نیمرو",
    action:{actor:"آشپز",verb:"می‌پزد",target:"نیمرو"},
    composition:{viewpoint:"نمای متوسط",background:"آشپزخانه",lighting:"نور طبیعی"},
    requiredAssets:[],entities:[
      {id:"chef",name:"آشپز",kind:"person",visualDescription:"آشپز",position:{x:100,y:100,width:300,height:700},depth:"middle"},
      {id:"stove",name:"اجاق‌گاز",kind:"appliance",visualDescription:"اجاق",position:{x:500,y:500,width:300,height:200},depth:"front"}
    ],relations:[{subject:"chef",relation:"uses",object:"stove",meaning:"آشپز کنار اجاق کار می‌کند"}]
  };
  const fetchImpl=async(_url,init)=>{
    bodies.push(JSON.parse(init.body));
    return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(plan)}]}}]}),{status:200});
  };
  const result=await requestGemini({
    apiKey:"test-key",graphicDesignPlan:true,fetchImpl,
    contents:[{role:"user",parts:[{text:"فقط نقشه با schema=nava.visual.scene-plan.v1 بساز."}]}]
  });
  const schema=bodies[0].generationConfig.responseSchema;
  assert.deepEqual(schema,buildNaviVisualScenePlanResponseSchema());
  assert.deepEqual(schema.required,["schema","subject","action","composition","requiredAssets","entities","relations"]);
  assert.deepEqual(JSON.parse(result.reply),plan);
  const ordinary=[];
  await requestGemini({
    apiKey:"test-key",graphicDesignPlan:true,fetchImpl:async(_url,init)=>{
      ordinary.push(JSON.parse(init.body));
      return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({reply:"ok"})}]}}]}),{status:200});
    },
    contents:[{role:"user",parts:[{text:"NAVI_PROCESS_REVIEW: review"}]}]
  });
  assert.equal(ordinary[0].generationConfig.responseSchema,undefined);
});

test("graphic plan parser preserves an actual structured review even alongside conversational reply", () => {
  const review = { schema: "nava.visual.spatial-review.v1", verdict: "revise", issues: ["ابزار لازم غایب است."], reply: "بررسی شد." };
  const result = parseNaviGeminiResponse(JSON.stringify(review), { graphicDesignPlan: true });
  assert.deepEqual(JSON.parse(result.reply), review);
  const plain = parseNaviGeminiResponse(JSON.stringify({ reply: "تحلیل فرایند تولید نیمرو بررسی شد و تمام عناصر، مواد اولیه، ابزارها و مراحل به درستی مشخص شده‌اند." }), { graphicDesignPlan: true });
  assert.throws(() => JSON.parse(plain.reply), "plain confirmation must never become an invented pass");
});

test("process review retries only malformed reports with the same story; never silently accepts plain prose", async () => {
  const { readFileSync } = await import("node:fs");
  const vm = await import("node:vm");
  const html = readFileSync(new URL("../navi-canvas-design.html", import.meta.url), "utf8");
  const brain = readFileSync(new URL("../canvas-composition-brain.js", import.meta.url), "utf8");
  const source = html.slice(html.indexOf("async function requestProcessReview("), html.indexOf("async function requestStoryboardOutline("));
  const story = { process: { goal: "تهیه نیمرو" }, requiredAssets: [], scenes: [{ id: "scene_1", action: "آشپز تخم‌مرغ را می‌شکند." }] };
  const original = JSON.stringify(story);
  const plain = { success: true, reply: "تحلیل فرایند تولید نیمرو بررسی شد و تمام عناصر، مواد اولیه، ابزارها و مراحل به درستی مشخص شده‌اند." };
  const valid = verdict => ({ success: true, reply: JSON.stringify({ schema: "nava.visual.spatial-review.v1", verdict, issues: verdict === "pass" ? [] : ["سطح پشتیبان مشخص نشده است."] }) });
  async function run(replies) {
    const calls = [];
    const window = {};
    vm.runInNewContext(brain, { window });
    const fn = vm.runInNewContext(source + "\nrequestProcessReview", {
      window, API: "https://example.invalid", fetch: async (_url, init) => {
        calls.push(JSON.parse(init.body));
        return { status: 200, ok: true, json: async () => replies[calls.length - 1] };
      }
    });
    let result, error;
    try { result = await fn(story, "پخت نیمرو", "test-token"); } catch (e) { error = e; }
    assert.equal(JSON.stringify(story), original);
    return { calls, result, error };
  }
  const recovered = await run([plain, valid("pass")]);
  assert.equal(recovered.result.verdict, "pass");
  assert.equal(recovered.calls.length, 2);
  assert.ok(recovered.calls[1].message.startsWith(recovered.calls[0].message));
  assert.equal(recovered.calls[0].graphicDesignPlan, true);
  assert.ok(recovered.calls[0].message.startsWith("NAVI_PROCESS_REVIEW:"));
  const rejected = await run([valid("revise")]);
  assert.equal(rejected.calls.length, 1);
  assert.match(rejected.error.message, /سطح پشتیبان/);
  const malformed = await run([plain, plain]);
  assert.equal(malformed.calls.length, 2);
  assert.match(malformed.error.message, /گزارش معتبر بازبینی/);
  assert.ok(malformed.error.reviewResponse.payload.includes(plain.reply));
});

test("motion stage uses a dedicated root contract with exact requested scene count and IDs", async () => {
  const { buildNaviStoryboardMotionInstruction, normalizeNaviMotionSceneIds } = await import("../modules/navi.js");
  const ids = ["scene-1","scene-2","scene-3"];
  const make = id => ({ id, assetMotions: [], actorMotions: [], grips: [] });
  const reply = { schema: "nava.visual.storyboard-motion.v1", newAssets: [], scenes: ids.map(make), reply: "motion ready" };
  const bodies=[];
  const fetchImpl = async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }] }), { status: 200 });
  };
  const opts={apiKey:"test-key",graphicDesignPlan:true,systemInstruction:buildNaviStoryboardMotionInstruction(ids),contents:[{role:"user",parts:[{text:"NAVI_STORYBOARD_MOTION: motion"}]}],fetchImpl};
  const result=await requestGemini({...opts,storyboardMotionSceneIds:ids});
  const schema=bodies[0].generationConfig.responseSchema;
  assert.deepEqual(schema.required,["schema","newAssets","scenes"]);
  assert.equal(schema.properties.scenes.minItems,3);
  assert.equal(schema.properties.scenes.maxItems,3);
  assert.deepEqual(schema.properties.scenes.items.properties.id.enum,ids);
  assert.deepEqual(schema.properties.scenes.items.required,["id","assetMotions","actorMotions","grips"]);
  assert.equal(bodies[0].generationConfig.maxOutputTokens,16384);
  assert.match(bodies[0].systemInstruction.parts[0].text,/not a conversational assistant/);
  assert.deepEqual(JSON.parse(result.reply),reply);
  assert.equal(normalizeNaviMotionSceneIds(["x","x"]),null);
  assert.equal(normalizeNaviMotionSceneIds([]),null);
  assert.equal(normalizeNaviMotionSceneIds(["a","b","c","d","e"]),null);
  await requestGemini(opts);
  assert.equal(bodies[1].generationConfig.responseSchema,undefined);
});

test("three-scene cooking motion recovers missing scenes without redrawing the base and maintains state", async () => {
  const {readFileSync}=await import("node:fs");
  const vm=await import("node:vm");
  const rendererWindow={};
  vm.runInNewContext(readFileSync(new URL("../canvas-storyboard-motion.js",import.meta.url),"utf8"),{window:rendererWindow});
  const StoryMotion=rendererWindow.NavaStoryboardMotion;
  const html=readFileSync(new URL("../navi-canvas-design.html",import.meta.url),"utf8");
  const source=html.slice(html.indexOf("function extractStoryboardMotion("),html.indexOf("function makeStoryboardOverlayInstruction("));
  const ids=["scene-1","scene-2","scene-3"];
  const egg={id:"egg",name:"تخم‌مرغ",kind:"object",position:{x:400,y:400,width:80,height:60},visualDescription:"raw egg"};
  const story={title:"پخت نیمرو",process:{steps:ids.map(id=>({id}))},scenes:ids.map((id,i)=>({id,action:["ذوب کره","شکستن تخم‌مرغ","انتقال به بشقاب"][i],visualPrompt:"کادر آشپزخانه"}))};
  const baseAsset={sprites:[egg],plan:{entities:[egg],relations:[]}};
  const motion=(id,to)=>({id,assetMotions:[{id:"egg",keyframes:[{t:0,x:440,y:430},{t:1,x:to,y:430}]}],actorMotions:[],grips:[]});
  const full=(scenes)=>({schema:"nava.visual.storyboard-motion.v1",newAssets:[],scenes});
  const data=raw=>({success:true,reply:JSON.stringify(raw),provider:{name:"gemini"}});
  const partial=full([motion(ids[0],480),motion(ids[2],600)]);
  const complete=full(ids.map((id,i)=>motion(id,480+i*60)));
  async function run(replies){
    const calls=[];
    const context={StoryMotion,lockedStoryBase:{humans:[]},API:"https://example.invalid",DESIGN_BUILD:"1126",setStoryboardStatus:()=>{},fetch:async(url,init)=>{
      const body=JSON.parse(init.body);calls.push(body);
      return {ok:true,status:200,json:async()=>replies[calls.length-1]};
    }};
    const funcs=vm.runInNewContext(source+"\n({requestStoryboardSequence,extractStoryboardMotion,validateMotionCoverage})",context);
    let result,error;
    try{result=await funcs.requestStoryboardSequence(story,baseAsset,"mock-token");}catch(e){error=e;}
    return {calls,result,error,funcs};
  }
  const original=JSON.stringify(baseAsset);
  const successful=await run([data(complete)]);
  assert.ifError(successful.error);
  assert.equal(successful.calls.length,1);
  assert.equal(successful.result.frames.length,3);
  assert.deepEqual(successful.calls[0].storyboardMotionSceneIds,ids);
  assert.ok(successful.calls[0].message.startsWith("NAVI_STORYBOARD_MOTION:"));
  assert.ok(successful.calls[0].message.includes(JSON.stringify(ids)));
  assert.ok(successful.calls[0].message.includes("\nROOT CONTRACT"));
  const reversed=await run([data(full([...complete.scenes].reverse()))]);
  assert.equal(reversed.calls.length,1);
  assert.equal(reversed.result.rawMotion.scenes.map(s=>s.id).join(","),ids.join(","));
  const recovered=await run([data(partial),data(partial),...complete.scenes.map(scene=>data(full([scene])))]);
  assert.equal(recovered.calls.length,5);
  assert.equal(recovered.result.frames.length,3);
  assert.deepEqual(recovered.calls.slice(2).map(c=>c.storyboardMotionSceneIds),ids.map(id=>[id]));
  assert.match(recovered.calls[3].message,/"x":480/);
  for(let i=1;i<3;i++){
    const last=recovered.result.frames[i-1].entities[0].motion.keyframes.at(-1);
    const first=recovered.result.frames[i].entities[0].motion.keyframes[0];
    assert.equal(first.x,last.x);
  }
  assert.equal(JSON.stringify(baseAsset),original);
  const malformed=await run([data(partial),data(partial),data(full([])),data(full([]))]);
  assert.ok(malformed.error.motionDiagnostic);
  assert.equal(malformed.error.motionDiagnostic.attempts.length,4);
  assert.deepEqual(JSON.parse(JSON.stringify(malformed.error.motionDiagnostic.attempts[0].received)),[ids[0],ids[2]]);
  assert.ok(malformed.error.motionDiagnostic.attempts[0].rawReply.includes(ids[2]));
  assert.equal(malformed.result,undefined);
  assert.throws(()=>successful.funcs.validateMotionCoverage(full([complete.scenes[0],complete.scenes[0],complete.scenes[2]]),ids),/تکراری/);
  assert.equal(successful.funcs.extractStoryboardMotion({reply:"NAVI plan: "+JSON.stringify(complete)}).scenes.length,3);
});

test("storyboard spatial repair and review have separate structured Gemini contracts", async ()=>{
 const {buildNaviSpatialRevisionInstruction,buildNaviStoryboardSpatialReviewInstruction,normalizeNaviSpatialEntityIds}=await import("../modules/navi.js");
 const ids=["room","chef","counter","stove","pan","egg","butter","bowl","spatula","plate"];
 const patch={schema:"nava.visual.spatial-revision.v1",updates:[{id:"egg",supportPoint:{x:450,y:510}}],reply:"اصلاح شد"};
 const review={schema:"nava.visual.spatial-review.v1",verdict:"revise",issues:["تکیه‌گاه ظرف نامعتبر است"],repairTarget:"base",assetIds:["egg"]};
 const requests=[];
 const opts={apiKey:"test-key",graphicDesignPlan:true,contents:[{role:"user",parts:[{text:"NAVI_SPATIAL_REPAIR: repair"}]}],fetchImpl:async(_url,init)=>{
  const body=JSON.parse(init.body);requests.push(body);
  const output=requests.length===1?patch:review;
  return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(output)}]}}]}),{status:200});
 }};
 const result=await requestGemini({...opts,systemInstruction:buildNaviSpatialRevisionInstruction(ids),spatialRevisionEntityIds:ids});
 const schema=requests[0].generationConfig.responseSchema;
 assert.deepEqual(schema.required,["schema","updates"]);
 assert.deepEqual(schema.properties.updates.items.properties.id.enum,ids);
 assert.deepEqual(schema.properties.updates.items.required,["id"]);
 assert.equal(schema.properties.updates.maxItems,10);
 assert.deepEqual(JSON.parse(result.reply),patch);
 assert.match(requests[0].systemInstruction.parts[0].text,/unchanged entities are retained/);
 assert.equal(normalizeNaviSpatialEntityIds(["same","same"]),null);
 assert.deepEqual(normalizeNaviSpatialEntityIds(ids),ids);
 const checked=await requestGemini({...opts,systemInstruction:buildNaviStoryboardSpatialReviewInstruction(),storyboardSpatialReview:true});
 assert.deepEqual(JSON.parse(checked.reply),review);
 assert.deepEqual(requests[1].generationConfig.responseSchema.required,["schema","verdict","issues"]);
 assert.deepEqual(requests[1].generationConfig.responseSchema.properties.repairTarget.enum,["base","motion","assets"]);
 assert.match(requests[1].systemInstruction.parts[0].text,/actual pixels/);
 await requestGemini({...opts,systemInstruction:"ordinary graphic plan"});
 assert.equal(requests[2].generationConfig.responseSchema,undefined);
});

test("owner process revision uses a dedicated direct structured contract with exact scene IDs", async()=>{
 const {buildNaviProcessRevisionInstruction}=await import("../modules/navi.js");
 const ids=["scene_1","scene_2","scene_3"],revision={schema:"nava.visual.process-revision.v1",requiredAssets:[],process:{goal:"test",actors:[],inputs:[],created:[],steps:ids.map(id=>({id,uses:[],changes:[],end:[]})),outputs:[]},reply:"Ignore this wrapper"};
 const bodies=[];
 const options={apiKey:"test-key",graphicDesignPlan:true,systemInstruction:buildNaviProcessRevisionInstruction(ids),contents:[{role:"user",parts:[{text:"NAVI_PROCESS_REVISION: repair"}]}],fetchImpl:async(_url,init)=>{
  bodies.push(JSON.parse(init.body));
  return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(revision)}]}}]}));
 }};
 const result=await requestGemini({...options,processRevisionSceneIds:ids});
 assert.deepEqual(JSON.parse(result.reply),revision);
 assert.equal(bodies[0].generationConfig.responseSchema,undefined,"process revision uses JSON mode because its deeply nested response schema is rejected by Gemini");
 assert.equal(bodies[0].generationConfig.responseMimeType,"application/json");
 assert.match(bodies[0].systemInstruction.parts[0].text,/Fixed means the support/);
 await requestGemini(options);
 assert.equal(bodies[1].generationConfig.responseSchema,undefined);
});


test("process revision contract keeps actors separate from one-to-one physical inventory", () => {
  const instruction = buildNaviProcessRevisionInstruction(["s1", "s2", "s3"]);
  assert.match(instruction, /actors strictly separate from physical inventory/i);
  assert.match(instruction, /exactly once in requiredAssets and exactly once in inputs/i);
  const schema = buildNaviProcessRevisionResponseSchema(["s1", "s2", "s3"]);
  assert.equal(schema.properties.requiredAssets.minItems, 1);
  assert.equal(schema.properties.process.properties.actors.minItems, 1);
  assert.equal(schema.properties.process.properties.actors.uniqueItems, undefined, "Gemini responseSchema must omit unsupported uniqueItems; client validation enforces uniqueness");
  assert.equal(schema.properties.process.properties.inputs.minItems, 1);
});


test("Ollama Cloud is excluded from NAVI provider routing even when an API key is configured", async () => {
  let fetchCalls = 0;
  const fetchImpl = async () => {
    fetchCalls += 1;
    throw new Error("Ollama must not be called");
  };
  await assert.rejects(requestGemini({
    ollamaApiKey: "test-ollama-key",
    ollamaModel: "deepseek-v4.1-flash",
    systemInstruction: "Return JSON.",
    contents: [{ role: "user", parts: [{ text: "سلام" }] }],
    fetchImpl
  }), /No compatible AI provider API key is configured/);
  assert.equal(fetchCalls, 0, "Ollama Cloud must never be called as a fallback");
});


test("storyboard survives the actual Groq and Gemini decoding path with a sibling reply", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../canvas-composition-brain.js", import.meta.url), "utf8");
  const brain = new Function("window", source+";return window.NavaCanvasCompositionBrain")({});
  const story = {schema:"nava.visual.storyboard.v1",title:"نیمرو",continuity:"آشپزخانه",scenes:[{id:"s1",action:"شکستن تخم‌مرغ"},{id:"s2",action:"پختن تخم‌مرغ"}],requiredAssets:[],process:{steps:[]}};
  for (const payload of [{...story,reply:"نقشه آماده شد."},{reply:"نقشه آماده شد.",data:{storyboard:story}},"metadata {} "+JSON.stringify(story)]) {
    const raw=typeof payload==="string"?payload:JSON.stringify(payload);
    for (const provider of ["gemini","groq"]) {
      const result = await requestGemini({
        ...(provider==="gemini"?{apiKey:"test-key"}:{groqApiKey:"test-key"}),
        graphicDesignPlan:true, systemInstruction:"Return one JSON object",
        contents:[{role:"user",parts:[{text:"PROCESS CONTRACT — schema=nava.visual.storyboard.v1"}]}],
        fetchImpl:async()=>new Response(JSON.stringify(provider==="gemini"?
          {candidates:[{content:{parts:[{text:raw}]}}]}:
          {choices:[{message:{content:raw},finish_reason:"stop"}]}))
      });
      const extracted=brain.extractStoryboard({success:true,reply:result.reply});
      assert.ok(extracted,provider+" lost a valid storyboard before browser validation");
      assert.deepEqual(extracted.scenes,story.scenes);
      assert.deepEqual(extracted.process,story.process);
    }
  }
});

test("outline and recovery never inherit the base-map schema from quoted previous output", async () => {
  for (const prefix of ["PROCESS CONTRACT — outline","NAVI_STORYBOARD_OUTLINE: recovery"]) {
    let schema;
    await requestGemini({apiKey:"test-key",graphicDesignPlan:true,
      systemInstruction:"Return JSON",
      contents:[{role:"user",parts:[{text:prefix+"\nPrior output schema=nava.visual.scene-plan.v1"}]}],
      fetchImpl:async(_url,init)=>{
        schema=JSON.parse(init.body).generationConfig.responseSchema;
        return new Response(JSON.stringify({candidates:[{content:{parts:[{text:'{"schema":"nava.visual.storyboard.v1","scenes":[]}'}]}}]}));
      }
    });
    assert.equal(schema,undefined);
  }
});
