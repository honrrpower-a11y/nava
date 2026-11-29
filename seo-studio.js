(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const setText = (node, value) => { if (node) node.textContent = String(value ?? ""); };
  const safeArray = value => Array.isArray(value) ? value : [];
  let auditBusy = false;

  function renderReport(report) {
    const panel = byId("seoAuditResults");
    if (!panel) throw new Error("بخش نمایش گزارش سئو پیدا نشد.");
    const h1 = safeArray(report.h1);
    const findings = safeArray(report.findings);
    panel.hidden = false;
    window.NAVA_SEO_LAST_REPORT = report;
    setText(byId("seoFinalUrl"), report.finalUrl);
    setText(byId("seoTitleValue"), report.title || "ثبت نشده");
    setText(byId("seoDescriptionValue"), report.description || "ثبت نشده");
    setText(byId("seoH1Value"), h1.length ? h1.join(" | ") : "ثبت نشده");
    setText(byId("seoMetrics"), [
      (report.wordCount ?? 0) + " واژه",
      (report.h2Count ?? 0) + " تیتر H2",
      (report.imageCount ?? 0) + " تصویر",
      (report.internalLinks ?? 0) + " لینک داخلی",
      (report.externalLinks ?? 0) + " لینک خارجی",
      "Open Graph: " + (report.ogTitle && report.ogDescription && report.ogImage ? "کامل" : "ناقص"),
      "JSON-LD: " + (report.structuredDataCount ?? 0)
    ].join(" · "));
    const counts = report.counts || {};
    setText(byId("seoCounts"), "موارد مهم: " + (counts.critical ?? 0) + "  |  نیازمند بازبینی: " +
      (counts.warning ?? 0) + "  |  موارد مناسب: " + (counts.good ?? 0));
    const list = byId("seoFindingList");
    list.replaceChildren();
    findings.forEach(item => {
      const row = document.createElement("article");
      const severity = ["critical", "warning", "good"].includes(item.severity) ? item.severity : "warning";
      row.className = "seo-finding seo-finding--" + severity;
      const heading = document.createElement("strong");
      heading.textContent = item.title || "یافته سئو";
      const detail = document.createElement("p");
      detail.textContent = item.detail || "";
      row.append(heading, detail);
      if (item.action) {
        const action = document.createElement("p");
        action.className = "seo-finding-action";
        action.textContent = (item.priority ? "اقدام پیشنهادی · " + item.priority + " : " : "اقدام پیشنهادی: ") + item.action;
        row.append(action);
      }
      list.append(row);
    });
    byId("seoDownloadReport").onclick = () => downloadReport(report, findings);
  }

  function downloadReport(report, findings) {
    const lines = [
      "NAVA SEO — گزارش بررسی صفحه", "نشانی: " + report.finalUrl,
      "عنوان: " + (report.title || "ثبت نشده"), "توضیحات: " + (report.description || "ثبت نشده"),
      "H1: " + (safeArray(report.h1).join(" | ") || "ثبت نشده"),
      "واژه‌ها: " + report.wordCount, "تصاویر: " + report.imageCount,
      "تصاویر بدون alt: " + report.imagesMissingAlt,
      "Open Graph: " + [report.ogTitle, report.ogDescription, report.ogImage].filter(Boolean).join(" | "),
      "داده ساختاریافته JSON-LD: " + (report.structuredDataCount ?? 0), "",
      ...findings.map(item => "[" + (item.priority || item.severity) + "] " + item.title + "\n" + item.detail + (item.action ? "\nاقدام پیشنهادی: " + item.action : ""))
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "nava-seo-report.txt"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildNaviRequest(report) {
    const findings = safeArray(report.findings);
    const summary = findings.map(item => "- [" + (item.priority || item.severity) + "] " + item.title + ": " + item.detail + (item.action ? " | اقدام: " + item.action : "")).join("\n");
    const message = [
      "این گزارش واقعی بررسی صفحه من است. بر اساس همین داده‌ها ایرادها را اولویت‌بندی کن و برنامه اصلاح عملی و مرحله‌ای بده.",
      "برای هر اقدام دلیل، اولویت و روش اجرای روشن بنویس. چیزی را که از گزارش قابل تشخیص نیست قطعی اعلام نکن.",
      "", "نشانی صفحه: " + report.finalUrl,
      "عنوان صفحه: " + (report.title || "ثبت نشده"),
      "توضیحات متا: " + (report.description || "ثبت نشده"),
      "تیترهای H1: " + (safeArray(report.h1).join(" | ") || "ثبت نشده"),
      "تعداد واژه‌ها: " + report.wordCount,
      "تعداد تیترهای H2: " + report.h2Count,
      "تعداد تصاویر: " + report.imageCount,
      "تصاویر بدون متن جایگزین: " + report.imagesMissingAlt,
      "لینک‌های داخلی: " + report.internalLinks,
      "لینک‌های خارجی: " + report.externalLinks,
      "دستور robots: " + (report.robots || "ثبت نشده"),
      "canonical: " + (report.canonical || "ثبت نشده"),
      "زبان سند: " + (report.lang || "ثبت نشده"),
      "پیش‌نمایش شبکه اجتماعی: " + [report.ogTitle, report.ogDescription, report.ogImage].filter(Boolean).join(" | "),
      "تعداد بلوک‌های JSON-LD: " + (report.structuredDataCount ?? 0),
      "", "یافته‌ها همراه با اقدام پیشنهادی:", summary || "یافته جزئی دیگری ثبت نشده است."
    ].join("\n");
    return {
      message,
      context: {
        task: "اولویت‌بندی گزارش واقعی و تدوین برنامه اصلاح سئو",
        brief: "گزارش صفحه: " + report.finalUrl + "\n" + summary
      }
    };
  }

  async function submitReportToNavi() {
    const report = window.NAVA_SEO_LAST_REPORT;
    const state = byId("seoNaviHandoffState");
    const replyWrap = byId("seoNaviReplyWrap");
    if (!report) return false;
    if (typeof window.navaSeoNaviRequest !== "function") {
      setText(state, "اتصال NAVI بارگذاری نشد.");
      return false;
    }
    const token = window.NAVA_SEO_CONFIG?.getToken?.();
    if (!token) {
      setText(state, "برای ارسال گزارش، ابتدا وارد حساب نوا شو.");
      return false;
    }
    setText(state, "در حال ارسال گزارش به NAVI…");
    setText(byId("seoNaviReply"), "");
    if (replyWrap) replyWrap.hidden = false;
    const request = buildNaviRequest(report);
    try {
      const sent = await window.navaSeoNaviRequest(request);
      if (sent === false) throw new Error("ارسال گزارش به NAVI انجام نشد؛ نشست ورود را بررسی کن.");
      return true;
    } catch (error) {
      setText(state, "ارسال ناموفق");
      setText(byId("seoNaviReply"), error?.message || "ارسال گزارش به NAVI ناموفق بود.");
      return false;
    }
  }

  async function copyStrategyReply() {
    const reply = byId("seoStrategyReply");
    const button = byId("seoStrategyCopy");
    const text = reply?.innerText?.trim() || "";
    if (!text || !button) return;
    const original = button.textContent;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const field = document.createElement("textarea");
        field.value = text;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.append(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("copy command failed");
      }
      button.textContent = "کپی شد ✓";
      window.setTimeout(() => { button.textContent = original; }, 1800);
    } catch {
      button.textContent = "کپی انجام نشد";
      window.setTimeout(() => { button.textContent = original; }, 2200);
    }
  }

  function init() {
    const form = byId("seoAuditForm");
    if (!form || form.dataset.initialized === "true") return;
    form.dataset.initialized = "true";
    window.addEventListener("nava:seo-status", event => setText(byId("seoNaviHandoffState"), event.detail?.status || ""));
    window.addEventListener("nava:seo-reply", event => {
      const reply = event.detail?.reply || "";
      if (window.NAVA_SEO_REQUEST_MODE === "strategy") {
        setText(byId("seoStrategyStatus"), "استراتژی دریافت شد");
        setText(byId("seoStrategyReply"), reply);
        const copyButton = byId("seoStrategyCopy");
        if (copyButton) copyButton.hidden = !reply.trim();
        byId("seoStrategyPlaceholder")?.setAttribute("hidden", "");
        window.NAVA_SEO_REQUEST_MODE = "";
        return;
      }
      setText(byId("seoNaviHandoffState"), "پاسخ NAVI دریافت شد");
      setText(byId("seoNaviReply"), reply);
      byId("seoNaviReplyWrap").hidden = false;
    });
    window.addEventListener("nava:seo-error", event => {
      const message = event.detail?.message || "خطا در ارتباط با NAVI";
      if (window.NAVA_SEO_REQUEST_MODE === "strategy") {
        setText(byId("seoStrategyStatus"), "ارسال ناموفق");
        setText(byId("seoStrategyReply"), message);
        const copyButton = byId("seoStrategyCopy");
        if (copyButton) copyButton.hidden = !message.trim();
        window.NAVA_SEO_REQUEST_MODE = "";
        return;
      }
      setText(byId("seoNaviHandoffState"), "ارسال ناموفق");
      setText(byId("seoNaviReply"), message);
      byId("seoNaviReplyWrap").hidden = false;
    });
    const strategyCopy = byId("seoStrategyCopy");
    if (strategyCopy && strategyCopy.dataset.initialized !== "true") {
      strategyCopy.dataset.initialized = "true";
      strategyCopy.addEventListener("click", copyStrategyReply);
    }
    const strategyForm = byId("seoNaviBriefForm");
    if (strategyForm && strategyForm.dataset.initialized !== "true") {
      strategyForm.dataset.initialized = "true";
      strategyForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!strategyForm.reportValidity()) return;
        const token = window.NAVA_SEO_CONFIG?.getToken?.();
        const status = byId("seoStrategyStatus");
        const button = byId("seoStrategySubmit");
        if (!token) {
          setText(status, "برای تدوین استراتژی ابتدا وارد حساب نوا شو.");
          return;
        }
        const site = byId("seoStrategySite")?.value.trim() || "";
        const business = byId("seoStrategyBusiness")?.value.trim() || "";
        const audience = byId("studioAudience-seo")?.value.trim() || "";
        const goal = byId("studioTask-seo")?.selectedOptions?.[0]?.textContent?.trim() || "";
        const evidence = byId("seoStrategyEvidence")?.value.trim() || "";
        const extra = byId("studioBrief-seo")?.value.trim() || "";
        const pageLines = (byId("seoStrategyPages")?.value || "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        const previousCrawlSummary = byId("seoStrategyCrawlSummary");
        if (previousCrawlSummary && !pageLines.length) {
          previousCrawlSummary.replaceChildren();
          previousCrawlSummary.hidden = true;
        }
        if (pageLines.length > 10) {
          setText(status, "برای حفظ زمان و پایداری، در هر نوبت حداکثر ۱۰ صفحه وارد کن.");
          return;
        }
        if (!site && !business && !evidence && !extra && !pageLines.length) {
          setText(status, "برای شروع، آدرس سایت یا حوزه فعالیت را وارد کن.");
          byId("seoStrategySite")?.focus();
          return;
        }
        let auditedPages = [];
        if (pageLines.length) {
          const config = window.NAVA_SEO_CONFIG;
          const token = config?.getToken?.();
          if (!token) {
            setText(status, "برای بررسی صفحات ابتدا وارد حساب نوا شو.");
            return;
          }
          let baseHost = "";
          try {
            const base = site ? new URL(site.includes("://") ? site : "https://" + site) : new URL(pageLines[0].includes("://") ? pageLines[0] : "https://" + pageLines[0]);
            if (!["http:", "https:"].includes(base.protocol)) throw new Error();
            baseHost = base.hostname.toLowerCase();
          } catch {
            setText(status, "دامنه اصلی یا اولین آدرس صفحه معتبر نیست.");
            return;
          }
          const urls = [];
          for (const raw of pageLines) {
            try {
              const parsed = new URL(raw.includes("://") ? raw : "https://" + raw);
              if (!["http:", "https:"].includes(parsed.protocol) || parsed.hostname.toLowerCase() !== baseHost) {
                throw new Error("همه صفحات باید از دامنه اصلی یکسان باشند: " + baseHost);
              }
              if (!urls.includes(parsed.href)) urls.push(parsed.href);
            } catch (error) {
              setText(status, error.message || "یکی از آدرس‌های فهرست معتبر نیست.");
              return;
            }
          }
          if (!urls.length) {
            setText(status, "حداقل یک آدرس صفحه معتبر وارد کن.");
            return;
          }
          button.disabled = true;
          button.textContent = "در حال بررسی صفحات…";
          setText(status, "در حال بررسی " + urls.length + " صفحه از دامنه " + baseHost + "…");
          for (let index = 0; index < urls.length; index += 1) {
            setText(status, "بررسی صفحه " + (index + 1) + " از " + urls.length + "…");
            try {
              const response = await fetch(config.apiBase + "/seo-audit", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
                body: JSON.stringify({ url: urls[index] }),
                cache: "no-store"
              });
              const data = await response.json().catch(() => null);
              if (!response.ok || !data?.success || !data.report) {
                auditedPages.push({ url: urls[index], error: data?.error || "بررسی صفحه ناموفق بود." });
                continue;
              }
              const report = data.report;
              auditedPages.push({
                url: report.finalUrl, title: report.title || "ثبت نشده",
                h1: (report.h1 || []).join(" | ") || "ثبت نشده",
                wordCount: report.wordCount, internalLinks: report.internalLinks,
                findings: (report.findings || []).filter(item => item.severity !== "good").slice(0, 5).map(item =>
                  "[" + (item.priority || item.severity) + "] " + item.title + (item.action ? "؛ اقدام: " + item.action : "")
                )
              });
            } catch (error) {
              auditedPages.push({ url: urls[index], error: error?.message || "خطای ارتباط" });
            }
          }
          const summaryHost = byId("seoStrategyCrawlSummary");
          if (summaryHost) {
            summaryHost.replaceChildren();
            const heading = document.createElement("strong");
            heading.textContent = "نتیجه بررسی صفحات (" + auditedPages.filter(item => !item.error).length + " از " + urls.length + " موفق)";
            summaryHost.append(heading);
            auditedPages.forEach(item => {
              const line = document.createElement("p");
              line.textContent = item.url + (item.error ? " — " + item.error : " — " + item.title + " — H1: " + item.h1);
              summaryHost.append(line);
            });
            summaryHost.hidden = false;
          }
        }
        const siteEvidence = auditedPages.length
          ? "گزارش واقعی بررسی صفحات ارائه‌شده (حداکثر ۱۰ URL؛ خطاها را موفق فرض نکن):\n" + auditedPages.map(item =>
              item.url + (item.error ? "\nخطا: " + item.error : "\nعنوان: " + item.title + "\nH1: " + item.h1 + "\nواژه‌ها: " + item.wordCount + "؛ لینک داخلی: " + item.internalLinks + "\nیافته‌ها: " + (item.findings.join(" | ") || "مورد هشدار ثبت نشد"))
            ).join("\n\n")
          : "";
        const message = [
          "نقش تو: استراتژیست ارشد SEO و مدیر برنامه رشد ارگانیک. خروجی را فارسی، دقیق، متناسب با همین سایت و قابل تبدیل به کار واقعی بنویس؛ توصیه عمومی و تکرار اصول کتابی کافی نیست.",
          "قانون شواهد: ابتدا مشخص کن دقیقاً چه URLهایی با موفقیت بررسی شده‌اند و چه داده‌هایی فقط از بریف کاربر آمده‌اند. هر نتیجه را با URL یا شاهد مربوط وصل کن. موارد استنباطی را «فرضیه» و داده‌های ناموجود را «نیازمند داده» بنام. از نمونه حداکثر ۱۰ صفحه، درباره کل سایت حکم قطعی نده. اگر صفحه‌ای بررسی نشده یا خطا داشته، آن را بررسی‌شده حساب نکن.",
          "اگر فقط دامنه وارد شده و هیچ صفحه‌ای بررسی نشده است، ادعای crawl، مشاهده صفحات، شناخت رقبا یا کشف شکاف محتوایی نکن. در این حالت یک نقشه اولیه و مشروط ارائه بده و دقیقاً مشخص کن برای تبدیل آن به استراتژی مبتنی بر شواهد چه URLها یا داده‌هایی لازم است.",
          "خروجی را دقیقاً با این ساختار و به همین ترتیب تولید کن:",
          "۱) خلاصه مدیریتی: وضعیت فعلی بر اساس شواهد، مهم‌ترین فرصت، مهم‌ترین ریسک و سطح اطمینان هرکدام.",
          "۲) دامنه بررسی و کیفیت داده: جدول URL، وضعیت بررسی، شواهد استخراج‌شده و محدودیت هر صفحه؛ سپس فهرست داده‌های در دسترس و داده‌های مفقود. بین «بررسی فنی URL» و «تحقیق بازار/کلمات کلیدی» تفاوت روشن بگذار.",
          "۳) تشخیص اختصاصی سایت: حداکثر ۵ مسئله یا فرصت اولویت‌دار. برای هر مورد بنویس: شاهد/URL، اثر احتمالی بر کسب‌وکار، اولویت، اطمینان، و اقدام اصلاحی. اگر شاهد نداری آن را یافته قطعی معرفی نکن.",
          "۴) نقشه خوشه‌های کلیدواژه: برای هر خوشه جدول شامل موضوع/عبارت محوری، عبارت‌های مرتبط پیشنهادی، نیت جست‌وجو، مخاطب، مرحله سفر مشتری، صفحه مقصد پیشنهادی و اولویت. عبارت‌ها را «فرضیه برای اعتبارسنجی» بنام مگر داده واقعی جست‌وجو ارائه شده باشد. حجم جست‌وجو، سختی، رتبه و CPC نساز.",
          "۵) معماری اطلاعات و نقشه URL: جدول مجزا برای URLهای موجودِ بررسی‌شده و صفحات جدیدِ پیشنهادی؛ ستون‌ها: موضوع اصلی، عبارت هدف یکتا، نیت، نوع صفحه، خوشه/صفحه مادر، لینک‌های ورودی پیشنهادی و دلیل ایجاد/عدم ایجاد. برای هر صفحه فقط یک هدف اصلی تعیین کن. هم‌نوع‌خواری را فقط با شواهد هم‌پوشانی صفحات موجود تشخیص بده؛ در غیر این صورت ریسک احتمالی علامت بزن.",
          "۶) برنامه لینک‌سازی داخلی: از کدام صفحه موجود به کدام صفحه موجود یا پیشنهادی، با چه انکر طبیعی و به چه دلیل لینک داده شود. لینک یا صفحه‌ای را که وجودش تأیید نشده، موجود فرض نکن.",
          "۷) برنامه اجرایی ۳۰/۶۰/۹۰ روزه: هر بازه را به اقدام‌های مشخص و قابل تحویل تقسیم کن. برای هر اقدام این فیلدها اجباری است: شناسه، اولویت، کار دقیق، صفحه/URL هدف، مسئول پیشنهادی، پیش‌نیاز، خروجی قابل تحویل، معیار پذیرش و KPI. از عبارت‌های مبهم مثل «بهبود محتوا» بدون شرح دقیق استفاده نکن.",
          "۸) وضعیت قابلیت اجرا برای تک‌تک اقدام‌ها را با یکی از این سه برچسب مشخص کن: «قابل انجام در همین گفت‌وگو» یعنی NAVI می‌تواند پیش‌نویس متن، عنوان، متادیتا، بریف یا چک‌لیست تولید کند؛ «نیازمند اقدام مالک/توسعه‌دهنده» یعنی باید در سایت، CMS، کد یا سرور تغییر انجام شود؛ «نیازمند داده/ابزار» یعنی بدون Search Console، ابزار تحقیق کلمات یا اطلاعات بیشتر قابل تصمیم قطعی نیست. هرگز ادعا نکن NAVI تغییری را در سایت منتشر یا اعمال کرده مگر ابزار و نتیجه واقعی آن در دسترس باشد.",
          "۹) سنجش و پایش: KPIهای مناسب با هدف کسب‌وکار، منبع اندازه‌گیری، تناوب بررسی و خط مبنا. اگر خط مبنا در داده‌ها نیست، بنویس «ابتدا ثبت شود» و عدد هدف ساختگی تعیین نکن.",
          "۱۰) پنج اقدام اول به ترتیب اجرا: هرکدام با اولین گام مشخص و نتیجه‌ای که باید تحویل داده شود. در پایان فقط داده‌های ضروریِ مفقود را کوتاه و دقیق فهرست کن.",
          "قواعد کیفیت: برنامه را به حوزه فعالیت، مخاطب، بازار جغرافیایی و هدف واردشده وصل کن. از ساخت صفحات مشابه، keyword stuffing، مقاله‌سازی حجیم و توصیه‌های بی‌ارتباط پرهیز کن. اگر اطلاعات کسب‌وکار یا مخاطب خالی است، آن را محدودیت اعلام کن نه اینکه خودت بازار را حدس بزنی. اولویت را بر اساس اثر تجاری، شواهد، هزینه و وابستگی تعیین کن.",
          "",
          "آدرس سایت: " + (site || "ارائه نشده"),
          "حوزه فعالیت و محصولات/خدمات: " + (business || "مشخص نشده"),
          "مخاطب و بازار: " + (audience || "نیازمند تعیین"),
          "هدف: " + (goal || "تشخیص بر اساس بریف"),
          "داده‌ها و شواهد موجود: " + (evidence || "ارائه نشده"),
          siteEvidence,
          "درخواست تکمیلی: " + (extra || "ندارد")
        ].join("\n");
        const request = {
          message,
          context: {
            task: "استراتژی رشد ارگانیک کل سایت",
            brief: ["سایت: " + site, "حوزه: " + business, "مخاطب: " + audience, "هدف: " + goal, evidence, siteEvidence, extra].filter(Boolean).join("\n")
          }
        };
        button.disabled = true;
        button.textContent = "در حال تدوین استراتژی…";
        setText(status, "در حال ارسال بریف و تدوین نقشه رشد توسط NAVI…");
        setText(byId("seoStrategyReply"), "");
        if (byId("seoStrategyCopy")) byId("seoStrategyCopy").hidden = true;
        byId("seoStrategyPlaceholder")?.removeAttribute("hidden");
        window.NAVA_SEO_REQUEST_MODE = "strategy";
        try {
          const sent = await window.navaSeoNaviRequest?.({ ...request, strategy: true });
          if (sent === false) throw new Error("ارسال به NAVI انجام نشد؛ نشست ورود را بررسی کن.");
        } catch (error) {
          window.NAVA_SEO_REQUEST_MODE = "";
          setText(status, "تدوین ناموفق");
          setText(byId("seoStrategyReply"), error?.message || "خطا در تدوین استراتژی");
        } finally {
          button.disabled = false;
          button.textContent = "تدوین استراتژی با NAVI";
        }
      });
    }
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (auditBusy) return;
      const input = byId("seoAuditUrl");
      const status = byId("seoAuditStatus");
      const button = byId("seoAuditSubmit");
      let value = input.value.trim();
      if (!value) {
        setText(status, "ابتدا آدرس صفحه را وارد کن.");
        input.reportValidity();
        input.focus();
        return;
      }
      // Accept common user input such as example.com without requiring the scheme.
      if (!value.includes("://")) value = "https://" + value;
      input.value = value;
      try {
        const parsedUrl = new URL(value);
        if (!["http:", "https:"].includes(parsedUrl.protocol) || !parsedUrl.hostname.includes(".")) {
          throw new Error("نشانی باید یک آدرس معتبر وب با دامنه کامل باشد.");
        }
      } catch (validationError) {
        setText(status, validationError?.message || "آدرس صفحه معتبر نیست. نمونه: https://example.com/page");
        input.focus();
        return;
      }
      if (!form.reportValidity()) {
        setText(status, "فرمت آدرس صفحه معتبر نیست. نمونه: https://example.com/page");
        input.focus();
        return;
      }
      const config = window.NAVA_SEO_CONFIG;
      const token = config?.getToken?.();
      if (!token) {
        // Do not open the generic NAVI composer: SEO audit requires an authenticated
        // session, and the empty composer otherwise prompts for an unrelated brief.
        setText(status, "برای شروع تحلیل فنی، ابتدا از دکمه «ورود / ثبت‌نام» وارد حساب نوا شو؛ سپس دوباره همین آدرس را بررسی کن.");
        return;
      }
      auditBusy = true;
      form.setAttribute("aria-busy", "true");
      button.disabled = true;
      button.querySelector("span").textContent = "در حال تحلیل…";
      setText(byId("seoNaviHandoffState"), "در انتظار ارسال");
      setText(status, "در حال دریافت صفحه و بررسی عناصر واقعی آن…");
      byId("seoAuditResults").hidden = true;
      try {
        let response;
        try {
          response = await fetch(config.apiBase + "/seo-audit", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
            body: JSON.stringify({ url: value }),
            cache: "no-store"
          });
        } catch (networkError) {
          throw new Error("ارتباط با سرویس تحلیل سئو برقرار نشد. اتصال اینترنت یا دسترسی سرویس را بررسی کن.");
        }
        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("پاسخ سرویس تحلیل سئو قابل‌خواندن نیست (HTTP " + response.status + ").");
        }
        if (!response.ok || !data.success || !data.report) {
          const reason = data?.error || data?.diagnostic || "تحلیل صفحه انجام نشد.";
          throw new Error(reason + " (HTTP " + response.status + (data?.code ? " · " + data.code : "") + ")");
        }
        renderReport(data.report);
        setText(status, "تحلیل فنی کامل شد؛ گزارش در حال ارسال خودکار به NAVI است…");
        await submitReportToNavi();
      } catch (error) {
        setText(status, error?.message || "در اجرای تحلیل خطایی رخ داد.");
        if (byId("seoAuditResults") && !byId("seoAuditResults").hidden && byId("seoNaviHandoffState")?.textContent === "در حال ارسال…") {
          setText(byId("seoNaviHandoffState"), "ارسال ناموفق");
        }
      } finally {
        auditBusy = false;
        form.removeAttribute("aria-busy");
        button.disabled = false;
        button.querySelector("span").textContent = "شروع تحلیل";
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
