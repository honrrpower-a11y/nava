(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const SESSION_KEY = "nava.managed-sites.verification.v1";
  const readTokens = () => { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "{}"); } catch { return {}; } };
  const saveToken = (id, token) => { const data = readTokens(); data[id] = token; try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(data)); } catch {} };
  const clearToken = id => { const data = readTokens(); delete data[id]; try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(data)); } catch {} };
  const text = (node, value) => { if (node) node.textContent = String(value ?? ""); };

  async function request(path, method = "GET", body = null) {
    const config = window.NAVA_SEO_CONFIG;
    const token = config?.getToken?.();
    if (!config?.apiBase || !token) throw new Error("برای مدیریت سایت‌ها ابتدا وارد حساب نوا شو.");
    let response;
    try {
      response = await fetch(config.apiBase + path, {
        method, cache: "no-store",
        headers: { Authorization: "Bearer " + token, ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {})
      });
    } catch { throw new Error("ارتباط با سرویس مدیریت سایت برقرار نشد."); }
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.success) throw new Error(data?.error || "عملیات مدیریت سایت ناموفق بود.");
    return data;
  }

  function showMessage(message, isError = false) {
    const status = byId("seoManagedSitesStatus");
    text(status, message);
    if (status) status.dataset.state = isError ? "error" : "success";
  }

  function renderAudit(audit) {
    const host = byId("seoManagedSitesAudit");
    if (!host) return;
    host.replaceChildren();
    if (!audit) { host.hidden = true; return; }
    const discovery = audit.discovery || {};
    const pages = Array.isArray(discovery.pages) ? discovery.pages : [];
    const siteFindings = Array.isArray(discovery.siteFindings) ? discovery.siteFindings : [];
    const summary = document.createElement("p");
    summary.textContent = "صفحات بررسی‌شده: " + pages.length + " · یافته‌های کل: " +
      (pages.reduce((n, page) => n + (page.findings || []).length, 0) + siteFindings.length) +
      (discovery.truncated ? " · بررسی نمونه‌ای و محدود بوده است." : "");
    host.append(summary);
    siteFindings.forEach(item => {
      const row = document.createElement("article");
      const heading = document.createElement("strong");
      heading.textContent = item.title || "یافته در سطح سایت";
      const detail = document.createElement("p");
      detail.textContent = "تعداد: " + (item.count || 0);
      row.append(heading, detail);
      host.append(row);
    });
    const list = document.createElement("ul");
    pages.slice(0, 12).forEach(page => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = page.finalUrl || page.requestedUrl || "#";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = page.title || page.finalUrl || "صفحه بررسی‌شده";
      const details = document.createElement("span");
      details.textContent = " — " + (page.findings || []).length + " مورد؛ " + (page.status || "وضعیت نامشخص");
      item.append(link, details);
      list.append(item);
    });
    host.append(list);
    host.hidden = false;
  }

  function renderSites(sites) {
    const host = byId("seoManagedSitesList");
    if (!host) return;
    host.replaceChildren();
    if (!sites.length) {
      const empty = document.createElement("p");
      empty.textContent = "هنوز سایتی به این فضای مدیریت اضافه نشده است.";
      host.append(empty);
      return;
    }
    sites.forEach(site => {
      const card = document.createElement("article");
      card.className = "seo-managed-site-card";
      const heading = document.createElement("strong");
      heading.textContent = site.label;
      const link = document.createElement("a");
      link.href = site.siteUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = site.siteUrl;
      const state = document.createElement("span");
      state.className = "seo-managed-site-state";
      state.textContent = site.status === "verified" ? "مالکیت تأییدشده" : "در انتظار تأیید مالکیت";
      card.append(heading, link, state);
      const actions = document.createElement("div");
      actions.className = "seo-managed-site-actions";
      if (site.status !== "verified") {
        const token = readTokens()[site.id];
        if (token) {
          const verify = document.createElement("button");
          verify.type = "button";
          verify.className = "btn-secondary";
          verify.textContent = "بررسی مالکیت دامنه";
          verify.addEventListener("click", async () => {
            verify.disabled = true;
            try {
              await request("/managed-sites/" + encodeURIComponent(site.id) + "/verify", "POST", { token });
              clearToken(site.id);
              showMessage("مالکیت دامنه تأیید شد.");
              await loadSites();
            } catch (error) { showMessage(error.message, true); verify.disabled = false; }
          });
          actions.append(verify);
        } else {
          const hint = document.createElement("small");
          hint.textContent = "برای تکمیل تأیید، توکن ثبت اولیه لازم است. اگر آن را نگه نداشتی، سایت را حذف و دوباره ثبت کن.";
          actions.append(hint);
        }
      } else {
        const scan = document.createElement("button");
        scan.type = "button";
        scan.className = "btn-primary";
        scan.textContent = "بررسی کامل سایت";
        scan.addEventListener("click", async () => {
          scan.disabled = true;
          showMessage("در حال کشف صفحات و ممیزی سایت…");
          try {
            const result = await request("/managed-sites/" + encodeURIComponent(site.id) + "/scan", "POST", { maxPages: 40 });
            renderAudit(result.audit);
            showMessage("ممیزی تمام شد. گزارش در سابقه همین سایت ذخیره شد.");
          } catch (error) { showMessage(error.message, true); }
          finally { scan.disabled = false; }
        });
        actions.append(scan);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn-secondary";
      remove.textContent = "حذف از فضای مدیریت";
      remove.addEventListener("click", async () => {
        if (!window.confirm("این سایت و سابقه ممیزی ذخیره‌شده آن از فضای مدیریت حذف شود؟")) return;
        remove.disabled = true;
        try { await request("/managed-sites/" + encodeURIComponent(site.id), "DELETE"); clearToken(site.id); await loadSites(); showMessage("سایت از فضای مدیریت حذف شد."); }
        catch (error) { showMessage(error.message, true); remove.disabled = false; }
      });
      actions.append(remove);
      card.append(actions);
      host.append(card);
    });
  }

  async function loadSites() {
    const result = await request("/managed-sites");
    renderSites(result.sites || []);
  }

  async function init() {
    const panel = byId("seoManagedSites");
    if (!panel) return;
    const form = byId("seoManagedSitesForm");
    const reload = byId("seoManagedSitesReload");
    if (reload) reload.addEventListener("click", async () => {
      reload.disabled = true;
      try { await loadSites(); showMessage("فهرست سایت‌ها به‌روز شد."); }
      catch (error) { showMessage(error.message, true); }
      finally { reload.disabled = false; }
    });
    if (form) form.addEventListener("submit", async event => {
      event.preventDefault();
      const urlInput = byId("seoManagedSiteUrl");
      const labelInput = byId("seoManagedSiteLabel");
      const button = byId("seoManagedSiteAdd");
      let value = urlInput.value.trim();
      if (value && !value.includes("://")) value = "https://" + value;
      button.disabled = true;
      try {
        const result = await request("/managed-sites", "POST", { url: value, label: labelInput.value.trim() });
        saveToken(result.site.id, result.verification.token);
        const box = byId("seoManagedSiteVerificationGuide");
        text(byId("seoManagedSiteVerificationPath"), result.verification.path);
        text(byId("seoManagedSiteVerificationContent"), result.verification.expectedContent);
        if (box) box.hidden = false;
        text(byId("seoManagedSiteVerificationHelp"), "این فایل را روی هاست دامنه قرار بده؛ مسیر و محتوای فایل باید دقیقاً مطابق زیر باشد. سپس «بررسی مالکیت دامنه» را بزن.");
        urlInput.value = "";
        labelInput.value = "";
        await loadSites();
        showMessage("سایت ثبت شد؛ تا زمان تأیید مالکیت فقط امکان ثبت و مشاهده وضعیت وجود دارد.");
      } catch (error) { showMessage(error.message, true); }
      finally { button.disabled = false; }
    });
    const copy = byId("seoManagedSiteCopyVerification");
    if (copy) copy.addEventListener("click", async () => {
      const value = byId("seoManagedSiteVerificationContent")?.textContent || "";
      try { await navigator.clipboard.writeText(value); showMessage("توکن تأیید کپی شد."); }
      catch { showMessage("کپی خودکار ممکن نیست؛ متن توکن را دستی کپی کن.", true); }
    });
    try { await loadSites(); }
    catch (error) { showMessage(error.message, true); }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();