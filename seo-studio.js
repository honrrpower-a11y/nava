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
      if (sent === false) return false; // NAVI has already emitted the specific error event; do not overwrite it.
      return true;
    } catch (error) {
      setText(state, "ارسال ناموفق");
      setText(byId("seoNaviReply"), error?.message || "ارسال گزارش به NAVI ناموفق بود.");
      return false;
    }
  }

  async function copyTextFrom(targetId, buttonId) {
    const reply = byId(targetId);
    const button = byId(buttonId);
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

  function extractStrategySummary(reply) {
    const text = String(reply || "").trim();
    if (!text) return "";
    const heading = /(?:^|\n)\s*(?:#{1,4}\s*)?(?:[۰-۹0-9]+[.)،-]\s*)?(?:\*\*)?خلاصه\s+مدیریتی[^\n]*/i;
    const match = heading.exec(text);
    if (match) {
      const start = match.index + (match[0].startsWith("\n") ? 1 : 0);
      const afterHeading = start + match[0].trimStart().length;
      const rest = text.slice(afterHeading);
      const nextSection = /\n\s*(?:#{1,4}\s*)?(?:[۰-۹0-9]+[.)،-]\s*)/;
      const end = nextSection.exec(rest);
      const section = rest.slice(0, end ? end.index : Math.min(rest.length, 1800)).trim();
      if (section) return section;
    }
    const paragraphs = text.split(/\n\s*\n/).map(part => part.trim()).filter(Boolean);
    return paragraphs.slice(0, 2).join("\n\n").slice(0, 1200) || text.slice(0, 1200);
  }
  function renderStrategyReply(reply) {
    const full = String(reply || "").trim();
    setText(byId("seoStrategyReply"), full);
    setText(byId("seoStrategySummary"), extractStrategySummary(full));
    const hasReply = Boolean(full);
    const summaryPanel = byId("seoStrategySummaryPanel");
    const fullPanel = byId("seoStrategyFullPanel");
    if (summaryPanel) summaryPanel.hidden = !hasReply;
    if (fullPanel) fullPanel.hidden = !hasReply;
    const copyButton = byId("seoStrategyCopy");
    if (copyButton) copyButton.hidden = !hasReply;
    const summaryCopyButton = byId("seoStrategySummaryCopy");
    if (summaryCopyButton) summaryCopyButton.hidden = !hasReply;
    byId("seoStrategyPlaceholder")?.toggleAttribute("hidden", hasReply);
  }
  const copyStrategySummary = () => copyTextFrom("seoStrategySummary", "seoStrategySummaryCopy");
  const copyStrategyReply = () => copyTextFrom("seoStrategyReply", "seoStrategyCopy");
  const copyAuditReply = () => copyTextFrom("seoNaviReply", "seoNaviReplyCopy");


  function renderStrategyDashboard(crawlData) {
    const dashboard = byId("seoStrategyDashboard");
    const discovery = crawlData?.discovery;
    if (!dashboard || !discovery) {
      if (dashboard) dashboard.hidden = true;
      return;
    }
    const pages = safeArray(discovery.pages);
    const failures = safeArray(discovery.failures);
    const discovered = Number(discovery.discoveredUrlCount) || safeArray(discovery.discoveredUrls).length || pages.length;
    const audited = pages.length;
    const counts = { critical: 0, warning: 0, good: 0 };
    pages.forEach(page => safeArray(page.findings).forEach(item => {
      if (Object.prototype.hasOwnProperty.call(counts, item.severity)) counts[item.severity] += 1;
    }));
    const maxCoverage = Math.max(discovered, audited, failures.length, 1);
    const maxFindings = Math.max(counts.critical, counts.warning, counts.good, 1);
    const set = (id, value) => setText(byId(id), Number(value || 0).toLocaleString("fa-IR"));
    const bar = (id, value, max) => {
      const node = byId(id);
      if (node) node.style.width = Math.max(0, Math.min(100, (Number(value || 0) / max) * 100)) + "%";
    };
    set("seoDashAudited", audited);
    set("seoDashDiscovered", discovered);
    set("seoDashCritical", counts.critical);
    set("seoDashWarning", counts.warning);
    set("seoDashDiscoveredCount", discovered);
    set("seoDashAuditedCount", audited);
    set("seoDashFailedCount", failures.length);
    set("seoDashCriticalCount", counts.critical);
    set("seoDashWarningCount", counts.warning);
    set("seoDashGoodCount", counts.good);
    bar("seoDashDiscoveredBar", discovered, maxCoverage);
    bar("seoDashAuditedBar", audited, maxCoverage);
    bar("seoDashFailedBar", failures.length, maxCoverage);
    bar("seoDashCriticalBar", counts.critical, maxFindings);
    bar("seoDashWarningBar", counts.warning, maxFindings);
    bar("seoDashGoodBar", counts.good, maxFindings);
    const footnote = byId("seoDashFootnote");
    if (footnote) {
      footnote.textContent = (discovery.truncated
        ? "این ممیزی نمونه‌ای و محدود است؛ همه صفحات سایت بررسی نشده‌اند. "
        : "آمار پوشش مربوط به URLهای کشف‌شده در همین اجراست. ") +
        "رتبه، کلیک و نمایش گوگل بدون اتصال Search Console در دسترس نیست.";
    }
    dashboard.hidden = false;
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
        renderStrategyReply(reply);
        window.NAVA_SEO_REQUEST_MODE = "";
        return;
      }
      setText(byId("seoNaviHandoffState"), "پاسخ NAVI دریافت شد");
      setText(byId("seoNaviReply"), reply);
      const auditCopyButton = byId("seoNaviReplyCopy");
      if (auditCopyButton) auditCopyButton.hidden = !reply.trim();
      byId("seoNaviReplyWrap").hidden = false;
    });
    window.addEventListener("nava:seo-error", event => {
      const message = event.detail?.message || "خطا در ارتباط با NAVI";
      if (window.NAVA_SEO_REQUEST_MODE === "strategy") {
        setText(byId("seoStrategyStatus"), "ارسال ناموفق");
        renderStrategyReply(message);
        window.NAVA_SEO_REQUEST_MODE = "";
        return;
      }
      setText(byId("seoNaviHandoffState"), "ارسال ناموفق");
      setText(byId("seoNaviReply"), message);
      const auditCopyButton = byId("seoNaviReplyCopy");
      if (auditCopyButton) auditCopyButton.hidden = !message.trim();
      byId("seoNaviReplyWrap").hidden = false;
    });
    const strategySummaryCopy = byId("seoStrategySummaryCopy");
    if (strategySummaryCopy && strategySummaryCopy.dataset.initialized !== "true") {
      strategySummaryCopy.dataset.initialized = "true";
      strategySummaryCopy.addEventListener("click", copyStrategySummary);
    }
    const strategyCopy = byId("seoStrategyCopy");
    if (strategyCopy && strategyCopy.dataset.initialized !== "true") {
      strategyCopy.dataset.initialized = "true";
      strategyCopy.addEventListener("click", copyStrategyReply);
    }
    const auditCopy = byId("seoNaviReplyCopy");
    if (auditCopy && auditCopy.dataset.initialized !== "true") {
      auditCopy.dataset.initialized = "true";
      auditCopy.addEventListener("click", copyAuditReply);
    }
    const strategyForm = byId("seoNaviBriefForm");
    if (strategyForm && strategyForm.dataset.initialized !== "true") {
      strategyForm.dataset.initialized = "true";
      let strategyMode = "smart";
      const setStrategyMode = mode => {
        strategyMode = mode === "manual" ? "manual" : "smart";
        const manual = strategyMode === "manual";
        byId("seoModeSmart")?.classList.toggle("is-active", !manual);
        byId("seoModeManual")?.classList.toggle("is-active", manual);
        byId("seoModeSmart")?.setAttribute("aria-pressed", String(!manual));
        byId("seoModeManual")?.setAttribute("aria-pressed", String(manual));
        const fields = byId("seoManualFields");
        if (fields) fields.hidden = !manual;
        const note = byId("seoSmartNote");
        if (note) note.hidden = manual;
        setText(byId("seoModeDescription"), manual
          ? "تو نوع عملیات، صفحات هدف و اولویت‌ها را مشخص می‌کنی؛ NAVI دقیقاً در همان محدوده تحلیل و پیشنهاد می‌دهد."
          : "NAVI سایت را کشف و تحلیل می‌کند، فرصت‌ها را اولویت‌بندی می‌کند و برنامه رشد ۳۰/۶۰/۹۰ روزه می‌سازد.");
        const submit = byId("seoStrategySubmit");
        if (submit && !submit.disabled) submit.textContent = manual ? "اجرای درخواست من با NAVI" : "کشف سایت و تدوین استراتژی با NAVI";
      };
      byId("seoModeSmart")?.addEventListener("click", () => setStrategyMode("smart"));
      byId("seoModeManual")?.addEventListener("click", () => setStrategyMode("manual"));
      strategyForm.addEventListener("reset", () => window.setTimeout(() => setStrategyMode("smart"), 0));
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
        const isManualMode = strategyMode === "manual";
        const selectedTask = isManualMode ? (byId("seoStrategyTask")?.selectedOptions?.[0]?.textContent?.trim() || "درخواست سفارشی") : "انتخاب مستقل NAVI";
        const manualPages = isManualMode ? (byId("seoStrategyPages")?.value || "").split(/\r?\n/).map(line => line.trim()).filter(Boolean) : [];
        const business = isManualMode ? (byId("seoStrategyBusiness")?.value.trim() || "") : "";
        const audience = isManualMode ? (byId("studioAudience-seo")?.value.trim() || "") : "";
        const goal = isManualMode ? (byId("studioTask-seo")?.selectedOptions?.[0]?.textContent?.trim() || "") : "";
        const evidence = isManualMode ? (byId("seoStrategyEvidence")?.value.trim() || "") : "";
        const extra = isManualMode ? (byId("studioBrief-seo")?.value.trim() || "") : "";
        const pageLines = manualPages;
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
        let crawlData = null;
        const config = window.NAVA_SEO_CONFIG;
        if ((site || pageLines.length) && !token) {
          setText(status, "برای کشف و بررسی صفحات ابتدا وارد حساب نوا شو.");
          return;
        }
        if (site || pageLines.length) {
          let startUrl;
          let baseHost = "";
          try {
            const rawBase = site || pageLines[0];
            startUrl = new URL(rawBase.includes("://") ? rawBase : "https://" + rawBase);
            if (!["http:", "https:"].includes(startUrl.protocol) || !startUrl.hostname.includes(".")) throw new Error();
            baseHost = startUrl.hostname.toLowerCase();
            for (const raw of pageLines) {
              const parsed = new URL(raw.includes("://") ? raw : "https://" + raw);
              if (!["http:", "https:"].includes(parsed.protocol) || parsed.hostname.toLowerCase() !== baseHost) {
                throw new Error("همه URLهای دستی باید از دامنه اصلی یکسان باشند: " + baseHost);
              }
            }
          } catch (error) {
            setText(status, error?.message || "دامنه اصلی یا یکی از URLهای دستی معتبر نیست.");
            return;
          }
          button.disabled = true;
          button.textContent = "در حال کشف و بررسی سایت…";
          setText(status, "در حال خواندن robots.txt و sitemap و کشف صفحات واقعی سایت…");
          try {
            const response = await fetch(config.apiBase + "/seo-discover", {
              method: "POST",
              headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
              body: JSON.stringify({ url: startUrl.href, urls: pageLines.slice(0, 10), maxPages: 18 }),
              cache: "no-store"
            });
            const data = await response.json().catch(() => null);
            if (!response.ok || !data?.success || !data?.discovery) {
              throw new Error(data?.error || "کشف خودکار صفحات سایت ناموفق بود.");
            }
            crawlData = data;
            window.NAVA_SEO_LAST_CRAWL = crawlData;
            renderStrategyDashboard(crawlData);
            auditedPages = Array.isArray(data.discovery.pages) ? data.discovery.pages : [];
            const summaryHost = byId("seoStrategyCrawlSummary");
            if (summaryHost) {
              summaryHost.replaceChildren();
              const heading = document.createElement("strong");
              heading.textContent = "کشف سایت: " + (data.discovery.discoveredUrlCount || 0) +
                " نشانی پیدا شد؛ " + (data.discovery.auditedCount || auditedPages.length) + " صفحه واقعاً ممیزی شد.";
              summaryHost.append(heading);
              const detail = document.createElement("p");
              detail.textContent = "Sitemap: " + ((data.discovery.sitemapFiles || []).length ? data.discovery.sitemapFiles.join("، ") : "پیدا نشد؛ پیوندهای داخلی صفحه اصلی بررسی شدند") +
                (data.discovery.truncated ? " — ممیزی نمونه‌ای و محدود به ۱۸ صفحه است." : "");
              summaryHost.append(detail);
              (data.discovery.applicationViews || []).forEach(view => {
                const line = document.createElement("p");
                line.textContent = "نمای داخلی برنامه: " + view.label + " — " + (view.heading || view.pageId) + " — URL مستقل نیست";
                summaryHost.append(line);
              });
              auditedPages.forEach(item => {
                const line = document.createElement("p");
                line.textContent = item.finalUrl + " — " + (item.title || "بدون عنوان") +
                  " — H1: " + ((item.h1 || []).join(" | ") || "ثبت نشده");
                summaryHost.append(line);
              });
              (data.discovery.failures || []).forEach(item => {
                const line = document.createElement("p");
                line.textContent = item.url + " — بررسی ناموفق: " + item.error;
                summaryHost.append(line);
              });
              summaryHost.hidden = false;
            }
            setText(status, "کشف و ممیزی انجام شد؛ NAVI در حال استخراج فرصت‌ها و برنامه ۳۰/۶۰/۹۰ روزه است…");
          } catch (error) {
            setText(status, error?.message || "کشف سایت انجام نشد.");
            return;
          } finally {
            button.disabled = false;
            button.textContent = isManualMode ? "اجرای درخواست من با NAVI" : "کشف سایت و تدوین استراتژی با NAVI";
          }
        }
        const siteEvidence = (crawlData
          ? [
              "گزارش کشف خودکار سایت (شواهد واقعی Worker):",
              "دامنه نهایی: " + crawlData.site.finalUrl,
              "robots.txt دریافت شد: " + (crawlData.discovery.robotsFetched ? "بله" : "خیر"),
              "فایل‌های sitemap: " + ((crawlData.discovery.sitemapFiles || []).join(" | ") || "پیدا نشد"),
              "تعداد URLهای کشف‌شده: " + crawlData.discovery.discoveredUrlCount,
              "تعداد صفحات واقعاً ممیزی‌شده: " + crawlData.discovery.auditedCount + " از سقف " + crawlData.discovery.auditLimit,
              "تعداد نماهای داخلی برنامه (بدون URL مستقل): " + (crawlData.discovery.applicationViewCount || 0),
              "نماهای داخلی استخراج‌شده از کنترل‌های واقعی سایت:",
              ...(crawlData.discovery.applicationViews || []).map(view => view.pageId + " — " + view.label + " — بخش متناظر در HTML: " + (view.sectionExists ? "پیدا شد" : "پیدا نشد") + " — تیتر: " + (view.heading || "ثبت نشده") + " — زیرتیترها: " + (view.subheadings || []).slice(0, 3).join("، ") + " — نمونه محتوای واقعی: " + (view.contentExcerpt || "قابل استخراج نبود").slice(0, 160) + " — URL مستقل و قابل ایندکس: خیر"),
              "URLهای کشف‌شده (نمونه تا ۳۰ مورد):",
              (crawlData.discovery.discoveredUrls || []).slice(0, 30).join("\n"),
              "خلاصه صفحات ممیزی‌شده:",
              ...auditedPages.map((report, index) => [
                (index + 1) + ") " + report.finalUrl,
                "عنوان: " + (report.title || "ثبت نشده") + " | H1: " + ((report.h1 || []).join("، ") || "ندارد"),
                "H2: " + ((report.h2 || []).slice(0, 2).join("، ") || "ندارد"),
                "شمارش: " + report.wordCount + " واژه، " + report.internalLinks + " لینک داخلی، " + report.imagesMissingAlt + " تصویر بدون alt",
                "یافته‌ها: " + (report.findings || []).filter(item => item.severity !== "good").slice(0, 3).map(item => item.code + ":" + item.title).join("؛ ")
              ].join(" | ")).join("\n"),
              "نمونه متن واقعی ۶ صفحه اول:",
              ...auditedPages.slice(0, 6).map(report => report.finalUrl + " — " + (report.contentExcerpt || "").slice(0, 140)),
              "صفحات ناموفق: " + (crawlData.discovery.failures || []).map(item => item.url + " — " + item.error).join(" | "),
              "محدودیت پوشش: فهرست URLها از sitemap/پیوندهای داخلی کشف شده؛ ممیزی فنی عمیق در این اجرا حداکثر ۱۸ صفحه است."
            ].join("\n")
          : auditedPages.length
            ? "گزارش صفحات دستی: " + auditedPages.map(item => item.url + (item.error ? " — " + item.error : " — " + item.title)).join("\n")
            : "").slice(0, 7200);
        const message = [
          isManualMode
            ? "نقش تو: متخصص ارشد SEO و مجری دقیق درخواست مالک سایت. حالت «کنترل توسط من» فعال است؛ دستور، صفحات هدف، هدف تجاری و محدودیت‌های کاربر مرجع اصلی تصمیم‌گیری هستند. ابتدا درخواست را به محدوده اجرایی روشن تبدیل کن و سپس فقط همان کار را انجام بده. اگر پیشنهاد تکمیلی داری آن را جداگانه با برچسب پیشنهاد ارائه کن؛ درخواست کاربر را بی‌اجازه با استراتژی دیگری جایگزین نکن. هیچ تغییر مستقیمی در سایت یا کد را بدون ابزار و تأیید صریح مالک انجام‌شده اعلام نکن."
            : "نقش تو: مدیر ارشد رشد ارگانیک و استراتژیست فنی SEO. در حالت هوشمند، خودت بر اساس شواهد واقعی سایت مسئله‌ها، اولویت‌ها، کلمات کلیدی و برنامه ۳۰/۶۰/۹۰ روزه را استخراج کن؛ کاربر لازم نیست این موارد را از قبل آماده کند.",
          "ابتدا شواهد crawl را تحلیل کن: عنوان‌ها، H1/H2، توضیحات، متن واقعی، لینک‌های داخلی، ایرادهای فنی و ساختار URL. صفحات موجود را از صفحات پیشنهادی جدا کن. URLهای کشف‌شده را موجود فرض کن فقط اگر در گزارش crawler آمده‌اند. صفحه ممیزی‌نشده را ممیزی‌شده معرفی نکن. اگر گزارش نماهای داخلی برنامه دارد، آن‌ها را قابلیت/نمای SPA بدان، نه URL مستقل یا صفحه‌ای که جداگانه در گوگل ایندکس می‌شود. از تعداد نماهای برنامه برای شناخت واقعی خدمات و استودیوها استفاده کن؛ شکاف میان نماهای داخلی و صفحات عمومی قابل‌خزش را تشخیص بده. برای خدماتی که نیت جست‌وجوی مستقل دارند، صفحه فرود عمومی با URL واقعی و محتوای اختصاصی پیشنهاد بده؛ هیچ‌کدام را تا زمان ایجاد و تأیید crawl، صفحه موجود اعلام نکن.",
          "از متن و تیترهای واقعی صفحات، موضوعات، خدمات/محصولات، پرسش‌های محتمل کاربران و خوشه‌های کلیدواژه را استخراج کن. عبارت‌های فاقد داده جست‌وجو را فرضیه بنام؛ حجم جست‌وجو، رتبه، CPC، سختی یا رقبا را جعل نکن. اگر داده SERP/Search Console در اختیار نیست، تحقیق رقبا و اعتبارسنجی تقاضا را به‌عنوان کار مشخص در برنامه بگذار، نه اینکه از کاربر بخواهی استراتژی را خودش بسازد.",
          "اگر حوزه کسب‌وکار یا مخاطب در فرم خالی است، آن‌ها را تا حدی که محتوای واقعی سایت پشتیبانی می‌کند استنباط کن و سطح اطمینان را مشخص کن؛ اگر شواهد کافی نیست، فرضیه را علامت بزن و برنامه اولیه را متوقف نکن.",
          isManualMode
            ? "در حالت کنترل توسط من، دامنه کار و ترتیب اولویت‌ها را از درخواست مالک بگیر. اگر جزئیات کافی نیست، با شواهد موجود پیش برو و فقط ابهام‌های واقعاً مسدودکننده را بپرس؛ کارهای خارج از محدوده را صرفاً به‌عنوان پیشنهاد جداگانه مطرح کن."
            : "برنامه ۳۰/۶۰/۹۰ روزه را خودت بساز و اقدامات را بر اساس اثر تجاری، شدت مشکل، وابستگی و هزینه مرتب کن. برای هر اقدام خروجی قابل تحویل، معیار پذیرش، مسئول پیشنهادی و KPI تعریف کن. کارهای قابل انجام در گفت‌وگو را همین‌جا با پیش‌نویس واقعی آماده کن؛ تغییر روی سایت/کد را بدون ابزار و تأیید مالک انجام‌شده اعلام نکن.",
          isManualMode
            ? "ساختار پاسخ در حالت کنترل توسط من: ۱) تأیید برداشت از درخواست و محدوده؛ ۲) یافته‌های واقعی از URLها و شواهد بررسی‌شده؛ ۳) اجرای دقیق نوع عملیات انتخاب‌شده («" + selectedTask + "»)؛ ۴) خروجی‌های عملی، اولویت‌ها و معیار پذیرش؛ ۵) مواردی که برای ادامه نیازمند انتخاب یا تأیید من هستند. فقط در صورت ارتباط با درخواست، برنامه ۳۰/۶۰/۹۰ روزه اضافه کن."
            : "ساختار پاسخ الزامی: ۱) خلاصه مدیریتی و تشخیص اختصاصی؛ ۲) دامنه کشف، URLهای پیدا شده و URLهای ممیزی‌شده/ناموفق؛ ۳) واقعیت‌ها، فرضیه‌ها و داده‌های مفقود؛ ۴) حداقل ۴ خوشه کلیدواژه مستخرج از محتوای سایت؛ ۵) نقشه صفحات موجود و صفحات پیشنهادی؛ ۶) حداقل ۳ مسیر لینک‌سازی داخلی؛ ۷) برنامه اجرایی ۳۰/۶۰/۹۰ روزه با حداقل ۸ اقدام شناسه‌دار و فیلدهای مسئول، پیش‌نیاز، خروجی قابل تحویل، معیار پذیرش، KPI و وضعیت اجرا؛ ۸) پنج اقدام اول؛ ۹) محدودیت‌ها و داده‌های لازم برای اعتبارسنجی.",
          "قانون شواهد: URLهای موفق و ناموفق را دقیقاً از گزارش بگیر. اگر sitemap پیدا نشد، بگو کشف از پیوندهای داخلی انجام شده. اگر ممیزی به سقف ۱۸ صفحه رسید، آن را نمونه محدود بنام؛ ادعای ممیزی کامل سایت نکن. برای رقبا یا آمار جست‌وجو منبع نساز.",
          "",
          "آدرس سایت: " + (site || pageLines[0] || "ارائه نشده"),
          "حوزه فعالیت و محصولات/خدمات: " + (business || "از محتوای واقعی سایت استنباط کن؛ فرضیه‌ها را مشخص کن"),
          "مخاطب و بازار: " + (audience || "از زبان، محتوا و خدمات سایت استنباط کن؛ فرضیه‌ها را مشخص کن"),
          "هدف: " + (goal || "استراتژی رشد ارگانیک کل سایت"),
          "داده‌ها و شواهد موجود: " + (evidence || "از crawl سایت استخراج کن"),
          siteEvidence,
          "حالت اجرا: " + (isManualMode ? "کنترل توسط من؛ اولویت با دستور صریح مالک" : "هوشمند با NAVI"),
          "نوع عملیات انتخاب‌شده: " + (isManualMode ? selectedTask : "انتخاب مستقل توسط NAVI"),
          "صفحات هدف تعیین‌شده توسط مالک: " + (pageLines.join(" | ") || "تعیین نشده؛ در محدوده دامنه crawl تصمیم بگیر"),
          "درخواست تکمیلی: " + (extra || "ندارد")
        ].join("\n");
        const request = {
          message,
          context: {
            task: isManualMode ? "اجرای درخواست سفارشی SEO با کنترل مالک" : "استراتژی رشد ارگانیک کل سایت",
            mode: isManualMode ? "user-controlled" : "autonomous",
            requestedOperation: isManualMode ? selectedTask : "autonomous-strategy",
            brief: ["حالت: " + (isManualMode ? "کنترل توسط من" : "هوشمند با NAVI"), "نوع عملیات: " + selectedTask, "سایت: " + site, "صفحات هدف: " + pageLines.join(" | "), "حوزه: " + business, "مخاطب: " + audience, "هدف: " + goal, evidence, siteEvidence, extra].filter(Boolean).join("\n")
          }
        };
        button.disabled = true;
        button.textContent = "در حال تدوین استراتژی…";
        setText(status, "در حال ارسال بریف و تدوین نقشه رشد توسط NAVI…");
        renderStrategyReply("");
        const dashboard = byId("seoStrategyDashboard");
        if (dashboard) dashboard.hidden = true;
        window.NAVA_SEO_LAST_CRAWL = null;
        window.NAVA_SEO_REQUEST_MODE = "strategy";
        try {
          const sent = await window.navaSeoNaviRequest?.({ ...request, strategy: true });
          if (sent === false) return; // NAVI has already emitted the specific error event; preserve its message.
        } catch (error) {
          window.NAVA_SEO_REQUEST_MODE = "";
          setText(status, "تدوین ناموفق");
          renderStrategyReply(error?.message || "خطا در تدوین استراتژی");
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
