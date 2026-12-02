import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";

const baseUrl = process.env.NAVA_BASE_URL || "https://honrrpower-a11y.github.io/nava/";
const statePath = process.env.NAVA_PLAYWRIGHT_STATE_PATH || "/tmp/nava-playwright-state.json";
let hasSignedInState = fs.existsSync(statePath);

// The saved owner token expires after 12 hours. Renew the signed token in-place
// through the Worker only when it is within the bounded 48-hour migration window.
// No credential or token value is printed to the workflow log.
if (hasSignedInState) {
  try {
    const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
    const expectedOrigin = "https://honrrpower-a11y.github.io";
    const originState = (state.origins || []).find(item => item.origin === expectedOrigin);
    const tokenItem = originState?.localStorage?.find(item => item.name === "nava_navi_session");
    if (tokenItem?.value) {
      const refreshResponse = await fetch("https://nava-music-api.honrrpower.workers.dev/navi-session-refresh", {
        method: "POST",
        headers: {
          Origin: expectedOrigin,
          Authorization: "Bearer " + tokenItem.value
        }
      });
      const refreshPayload = await refreshResponse.json().catch(() => ({}));
      if (!refreshResponse.ok) {
        let claims = {};
        try {
          const payloadPart = tokenItem.value.split(".")[0];
          const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
          claims = JSON.parse(Buffer.from(normalized, "base64").toString("utf8"));
        } catch { claims = {}; }
        console.log("SESSION_REFRESH_REJECTION " + JSON.stringify({
          status: refreshResponse.status,
          code: refreshPayload.code || "",
          error: refreshPayload.error || "",
          subjectKind: claims.sub === "owner" ? "owner" : (claims.sub ? "account" : "missing"),
          role: claims.role || "",
          expiredSeconds: Number.isFinite(claims.exp) ? Math.max(0, Math.floor(Date.now() / 1000) - claims.exp) : null,
          issuedSecondsAgo: Number.isFinite(claims.iat) ? Math.max(0, Math.floor(Date.now() / 1000) - claims.iat) : null
        }));
      }
      if (refreshResponse.ok && refreshPayload.success && refreshPayload.token) {
        const expiry = String(Date.now() + Number(refreshPayload.expiresIn || 43200) * 1000);
        const expiryItem = originState.localStorage.find(item => item.name === "nava_navi_expiry");
        if (expiryItem) expiryItem.value = expiry;
        else originState.localStorage.push({ name: "nava_navi_expiry", value: expiry });
        tokenItem.value = refreshPayload.token;
        fs.writeFileSync(statePath, JSON.stringify(state), { mode: 0o600 });
        console.log("SESSION_REFRESH: saved owner session renewed securely for this isolated browser run.");
      } else {
        console.log("SESSION_REFRESH: saved session could not be renewed; authenticated checks will be skipped. HTTP " + refreshResponse.status);
      }
    } else {
      console.log("SESSION_REFRESH: storage state contains no owner session key.");
    }
  } catch (error) {
    console.log("SESSION_REFRESH: storage state could not be refreshed (" + String(error?.message || error).slice(0, 180) + ").");
  }
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext(hasSignedInState ? { storageState: statePath } : {});
const page = await context.newPage();

try {
  let response = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    response = await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
    if (response && response.status() < 500) break;
    if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 2000 * (attempt + 1)));
  }
  assert.ok(response && response.ok(), `NAVA home page did not load successfully after retries: ${response?.status()}`);
  await page.waitForSelector("#seoPage", { state: "attached", timeout: 30000 });
  await page.waitForFunction(() => Boolean(window.NAVA_SEO_CONFIG), null, { timeout: 30000 });

  const sessionProbe = await page.evaluate(() => {
    const expiry = Number(localStorage.getItem("nava_navi_expiry") || sessionStorage.getItem("nava_navi_expiry") || 0);
    const storedToken = localStorage.getItem("nava_navi_session") || sessionStorage.getItem("nava_navi_session");
    const appToken = window.NAVA_SEO_CONFIG?.getToken?.();
    return {
      origin: location.origin,
      storedTokenPresent: Boolean(storedToken),
      expiryPresent: Boolean(expiry),
      expiryValid: Boolean(expiry && Date.now() < expiry),
      appTokenPresent: Boolean(appToken),
      accessGateActive: Boolean(document.querySelector(".nava-access-panel")?.classList.contains("is-gate-active"))
    };
  });
  console.log("SESSION_DIAGNOSTIC " + JSON.stringify(sessionProbe));

  const canRunAuthenticatedChecks = Boolean(hasSignedInState && sessionProbe.appTokenPresent);
  if (!canRunAuthenticatedChecks) {
    console.log("SKIP: public NAVA page loaded, but no valid NAVI session is available; authenticated SEO checks require a refreshed sign-in.");
  } else {

  await page.evaluate(() => {
    if (typeof window.showPage === "function") window.showPage("seoPage");
    else document.querySelector('[aria-label="ورود به استودیوی سئو"]')?.click();
  });
  if (hasSignedInState) await page.locator("#seoPage").waitFor({ state: "visible", timeout: 15000 });
  const seoUiProbe = await page.evaluate(() => {
    const target = document.querySelector("#seoStrategySite");
    const chain = [];
    for (let node = target; node && chain.length < 7; node = node.parentElement) {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      chain.push({
        tag: node.tagName,
        id: node.id || "",
        className: typeof node.className === "string" ? node.className : "",
        hidden: node.hidden,
        display: style.display,
        visibility: style.visibility,
        opacity: style.opacity,
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      });
    }
    return { pageActive: document.querySelector("#seoPage")?.classList.contains("active"), modeButtonVisible: Boolean(document.querySelector("#seoModeSmart")?.getBoundingClientRect().height), chain };
  });
  console.log("SEO_UI_DIAGNOSTIC " + JSON.stringify(seoUiProbe));
  // The SEO workspace is intentionally behind a workflow choice. Follow the same first step as a real user.
  await page.locator("#seoModeSmart").waitFor({ state: "visible", timeout: 15000 });
  await page.locator("#seoModeSmart").click();
  await page.locator("#seoWorkspaceTab-overview").waitFor({ state: "visible", timeout: 15000 });
  // The strategy form lives in its own workspace tab; overview is selected by default after choosing a mode.
  await page.locator("#seoWorkspaceTab-strategy").waitFor({ state: "visible", timeout: 15000 });
  await page.locator("#seoWorkspaceTab-strategy").click();
  await page.locator("#seoStrategySite").waitFor({ state: hasSignedInState ? "visible" : "attached", timeout: 15000 });
  assert.match(await page.locator("#seoAuditTitle").innerText(), /کدام صفحه را بررسی کنیم/);
  console.log("PASS: live NAVA loads and SEO studio opens.");

  // Exercise the real theme switch and inspect the SEO execution workspace in both themes.
  await page.locator("#seoWorkspaceTab-execution").click();
  await page.locator("#seoWorkspacePanel-execution").waitFor({ state: "visible" });
  const themeToggle = page.locator("#themeToggle");
  await themeToggle.waitFor({ state: "visible" });
  const inspectExecutionTheme = () => page.evaluate(() => {
    const panel = document.querySelector("#seoWorkspacePanel-execution");
    const intro = panel?.querySelector(".seo-execution-intro");
    const summary = panel?.querySelector(".seo-execution-summary");
    const stat = panel?.querySelector(".seo-execution-stat");
    const action = panel?.querySelector(".seo-roadmap-action");
    const control = action?.querySelector("select, button");
    const styleOf = node => {
      if (!node) return null;
      const style = getComputedStyle(node);
      return { background: style.backgroundColor, color: style.color, border: style.borderTopColor };
    };
    return {
      theme: document.body.classList.contains("light") ? "light" : "dark",
      intro: styleOf(intro),
      summary: styleOf(summary),
      stat: styleOf(stat),
      control: styleOf(control),
      executionVisible: Boolean(panel && !panel.hidden && intro?.getBoundingClientRect().height > 0)
    };
  });
  const originalTheme = await page.evaluate(() => document.body.classList.contains("light") ? "light" : "dark");
  if (originalTheme !== "dark") await themeToggle.click();
  const darkSnapshot = await inspectExecutionTheme();
  assert.equal(darkSnapshot.theme, "dark", "SEO execution workspace did not enter dark theme.");
  await themeToggle.click();
  const lightSnapshot = await inspectExecutionTheme();
  assert.equal(lightSnapshot.theme, "light", "SEO execution workspace did not enter light theme.");
  assert.equal(darkSnapshot.executionVisible, true, "SEO execution workspace is not visible in dark theme.");
  assert.equal(lightSnapshot.executionVisible, true, "SEO execution workspace is not visible in light theme.");
  assert.notEqual(darkSnapshot.intro?.background, lightSnapshot.intro?.background,
    "SEO execution panel background did not change between dark and light themes.");
  assert.ok(darkSnapshot.intro?.color && lightSnapshot.intro?.color,
    "SEO execution panel text color could not be computed in both themes.");
  if (darkSnapshot.stat && lightSnapshot.stat) {
    assert.notEqual(darkSnapshot.stat.background, lightSnapshot.stat.background,
      "SEO execution summary cards did not adapt to both themes.");
  }
  if (darkSnapshot.control && lightSnapshot.control) {
    assert.ok(darkSnapshot.control.color && lightSnapshot.control.color,
      "SEO execution controls have no computed text color.");
    assert.ok(darkSnapshot.control.border && lightSnapshot.control.border,
      "SEO execution controls have no computed border color.");
  }
  console.log("PASS: SEO execution workspace adapts to dark and light themes.");

  // Run a real authenticated SEO audit against the public NAVA deployment.
  // This verifies the live Worker route and crawler, not just page rendering.
  const liveAudit = await page.evaluate(async (targetUrl) => {
    const config = window.NAVA_SEO_CONFIG;
    const token = config?.getToken?.();
    if (!config?.apiBase || !token) return { authenticated: false, reason: "SEO API configuration or session token unavailable" };
    const response = await fetch(String(config.apiBase).replace(/\/$/, "") + "/seo-audit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ url: targetUrl }),
      cache: "no-store"
    });
    const body = await response.json().catch(() => ({}));
    return { authenticated: response.status !== 401, status: response.status, body };
  }, baseUrl);
  assert.equal(liveAudit.authenticated, true, "Live SEO audit rejected the authenticated session.");
  assert.equal(liveAudit.status, 200, `Live SEO audit failed (HTTP ${liveAudit.status}): ${liveAudit.body?.error || ""}`);
  assert.equal(liveAudit.body?.success, true, "Live SEO audit did not return success.");
  assert.ok(liveAudit.body?.report?.finalUrl, "Live SEO audit did not return the final page URL.");
  assert.ok(Array.isArray(liveAudit.body?.report?.findings), "Live SEO audit did not return structured findings.");
  console.log("PASS: authenticated live SEO audit returns real page evidence and structured findings.");

  const liveDiscovery = await page.evaluate(async (targetUrl) => {
    const config = window.NAVA_SEO_CONFIG;
    const token = config?.getToken?.();
    const response = await fetch(String(config.apiBase).replace(/\/$/, "") + "/seo-discover", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ url: targetUrl, maxPages: 10 }),
      cache: "no-store"
    });
    const body = await response.json().catch(() => ({}));
    return { status: response.status, body };
  }, baseUrl);
  assert.equal(liveDiscovery.status, 200, `Live site discovery failed (HTTP ${liveDiscovery.status}): ${liveDiscovery.body?.error || ""}`);
  assert.equal(liveDiscovery.body?.success, true, "Live site discovery did not return success.");
  assert.ok(Number(liveDiscovery.body?.discovery?.auditedCount) >= 1, "Live crawler did not audit any pages.");
  assert.ok(Array.isArray(liveDiscovery.body?.discovery?.pages), "Live crawler did not return page reports.");
  console.log("PASS: live multi-page crawler discovers and audits public NAVA pages.");

  // Verify the live connector readiness endpoints and per-account site inventory.
  const connectorReadiness = await page.evaluate(async () => {
    const config = window.NAVA_SEO_CONFIG;
    const token = config?.getToken?.();
    const base = String(config?.apiBase || "").replace(/\/$/, "");
    const headers = { Authorization: "Bearer " + token };
    const get = async path => {
      const response = await fetch(base + path, { headers, cache: "no-store" });
      const body = await response.json().catch(() => ({}));
      return { status: response.status, body };
    };
    const [gsc, wordpress, managedSites] = await Promise.all([
      get("/gsc/status"), get("/wp/status"), get("/managed-sites")
    ]);
    return { gsc, wordpress, managedSites };
  });
  for (const [name, result] of Object.entries(connectorReadiness)) {
    assert.equal(result.status, 200, `${name} readiness endpoint failed (HTTP ${result.status}): ${result.body?.error || ""}`);
    assert.equal(result.body?.success, true, `${name} readiness endpoint did not return success.`);
  }
  assert.equal(typeof connectorReadiness.gsc.body.configured, "boolean", "Search Console readiness did not report its OAuth configuration state.");
  assert.equal(typeof connectorReadiness.wordpress.body.connected, "boolean", "WordPress readiness did not report its connection state.");
  assert.ok(Array.isArray(connectorReadiness.managedSites.body.sites), "Managed-sites endpoint did not return the signed-in user's site inventory.");
  console.log("PASS: live Search Console, WordPress and managed-sites endpoints respond with authenticated account-scoped readiness.");
  console.log("SEO_CONNECTOR_READINESS " + JSON.stringify({
    searchConsoleConfigured: connectorReadiness.gsc.body.configured,
    searchConsoleConnected: connectorReadiness.gsc.body.connected,
    wordpressConnected: connectorReadiness.wordpress.body.connected,
    managedSitesCount: connectorReadiness.managedSites.body.sites.length
  }));
  if (originalTheme === "dark") await themeToggle.click();
  await page.locator("#seoWorkspaceTab-strategy").click();

  if (!hasSignedInState) {
    console.log("SKIP: no signed-in browser state supplied; authenticated workspace restore was not attempted.");
    process.exitCode = 0;
  } else {
    const result = await page.evaluate(async () => {
      const config = window.NAVA_SEO_CONFIG;
      const token = config?.getToken?.();
      if (!config?.apiBase || !token) return { authenticated: false, reason: "NAVA_SEO_CONFIG token unavailable" };
      const apiBase = String(config.apiBase).replace(/\/$/, "");
      const response = await fetch(apiBase + "/managed-sites/seo-workspace", {
        method: "GET",
        cache: "no-store",
        headers: { Authorization: "Bearer " + token }
      });
      const body = await response.json().catch(() => ({}));
      return { authenticated: response.status !== 401, status: response.status, body };
    });
    assert.equal(result.authenticated, true, `Signed-in state was rejected by the SEO workspace API (HTTP ${result.status ?? "unknown"}): ${result.reason ?? result.body?.error ?? ""}`);
    assert.equal(result.status, 200, "SEO workspace API did not return HTTP 200.");
    assert.equal(result.body?.success, true, "SEO workspace API did not confirm success.");

    const workspace = result.body.workspace;
    if (!workspace || workspace.schema !== "nava.seo.workspace.v1" || !workspace.strategy) {
      console.log("PASS: authenticated workspace endpoint responds; no saved strategy exists yet, so UI restoration is not applicable.");
    } else {
      const expectedStrategy = workspace.strategy.trim();
      const expectedSite = result.body.siteUrl || "";
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.evaluate(() => window.showPage?.("seoPage"));
      await page.locator("#seoWorkspaceTab-strategy").waitFor({ state: "visible", timeout: 15000 });
      await page.locator("#seoWorkspaceTab-strategy").click();
      await page.evaluate(() => {
        const panel = document.querySelector("#seoWorkspacePanel-strategy");
        if (panel?.parentElement) panel.parentElement.hidden = false;
        if (panel) panel.hidden = false;
      });
      await page.locator("#seoWorkspacePanel-strategy").waitFor({ state: "visible", timeout: 15000 });
      await page.locator("#seoStrategySite").waitFor({ state: "visible", timeout: 15000 });
      await page.waitForFunction(
        () => {
          const status = document.querySelector("#seoStrategyStatus")?.textContent || "";
          const reply = document.querySelector("#seoStrategyReply")?.textContent?.trim() || "";
          return status.includes("از حافظه امن حساب بازیابی شد") ||
            status.includes("حافظه آنلاین سئو در دسترس نبود") ||
            status.includes("ورود به حساب کامل نشد") ||
            Boolean(reply);
        },
        null,
        { timeout: 30000 }
      );
      const restoredStrategy = (await page.locator("#seoStrategyReply").textContent() || "").trim();
      assert.equal(restoredStrategy, expectedStrategy, "Saved SEO strategy was not restored after a full page reload.");
      if (expectedSite) {
        await page.waitForFunction(
          (site) => document.querySelector("#seoStrategySite")?.value === site,
          expectedSite,
          { timeout: 15000 }
        );
      }

      console.log("PASS: authenticated SEO strategy and site URL survive a full page reload.");

      if (process.env.NAVA_RUN_LIVE_STRATEGY_GENERATION === "true") {
        // Exercise a fresh NAVI strategy generation against the live site. Preserve and
        // restore the account's existing workspace so this smoke test is non-destructive.
        // Use a separate real public host for generation so the user's NAVA workspace
        // is never overwritten by a long-running smoke test.
        const generationSite = "https://example.org/";
        const apiDetails = await page.evaluate(() => ({
          apiBase: String(window.NAVA_SEO_CONFIG?.apiBase || "").replace(/\/$/, ""),
          token: window.NAVA_SEO_CONFIG?.getToken?.() || "",
          origin: location.origin
        }));
        assert.ok(apiDetails.apiBase && apiDetails.token, "Authenticated SEO API details unavailable for the safe generation test.");
        const isolatedBeforeResponse = await fetch(
          apiDetails.apiBase + "/managed-sites/seo-workspace?site=" + encodeURIComponent(generationSite),
          { headers: { Origin: apiDetails.origin, Authorization: "Bearer " + apiDetails.token }, cache: "no-store" }
        );
        const isolatedBefore = await isolatedBeforeResponse.json().catch(() => ({}));
        assert.equal(isolatedBeforeResponse.status, 200,
          `Could not inspect isolated SEO test workspace (HTTP ${isolatedBeforeResponse.status}).`);
        assert.equal(isolatedBefore.success, true, "Isolated SEO test workspace could not be inspected.");
        assert.ok(!isolatedBefore.workspace?.strategy,
          "Refusing to overwrite an existing SEO workspace for the isolated IANA test host.");
        const preflight = await fetch(apiDetails.apiBase + "/managed-sites/seo-workspace", {
          method: "OPTIONS",
          headers: {
            Origin: apiDetails.origin,
            "Access-Control-Request-Method": "PUT",
            "Access-Control-Request-Headers": "authorization,content-type"
          }
        });
        assert.equal(preflight.status, 204, `SEO workspace PUT preflight failed (HTTP ${preflight.status}).`);
        assert.match(preflight.headers.get("access-control-allow-methods") || "", /\bPUT\b/,
          "Worker preflight does not advertise PUT for SEO workspace persistence.");
        console.log("PASS: authenticated SEO workspace PUT preflight is allowed by the live Worker.");
        let naviFailureResponse = null;
        page.on("response", async response => {
          if (response.url().includes("/navi") && response.status() >= 400) {
            try { naviFailureResponse = await response.json(); } catch { naviFailureResponse = { status: response.status() }; }
          }
        });
        let generationError = null;
        try {
          await page.locator("#seoStrategySite").fill(generationSite);
          await page.locator("#seoStrategySubmit").click();
          await page.waitForFunction(
            ({ previous }) => {
              const reply = (document.querySelector("#seoStrategyReply")?.textContent || "").trim();
              const status = (document.querySelector("#seoStrategyStatus")?.textContent || "").trim();
              const actions = document.querySelectorAll("#seoRoadmapActionList .seo-roadmap-action").length;
              const success = reply.length > 300 && reply !== previous && actions >= 8 &&
                !/در حال (?:کشف|تدوین|ارسال|خواندن|تکمیل)/.test(status);
              const failed = /ناموفق|خطا|پایان یافته|معتبر نیست|پاسخ خالی/.test(status);
              return success || failed;
            },
            { previous: expectedStrategy },
            { timeout: 240000 }
          );
          const generated = await page.evaluate(() => ({
            reply: (document.querySelector("#seoStrategyReply")?.textContent || "").trim(),
            actions: [...document.querySelectorAll("#seoRoadmapActionList .seo-roadmap-action")].map(node => node.innerText.trim()),
            status: (document.querySelector("#seoStrategyStatus")?.textContent || "").trim()
          }));
          console.log("LIVE_SEO_STRATEGY_RESULT " + JSON.stringify({
            status: generated.status,
            replyCharacters: generated.reply.length,
            actionCount: generated.actions.length,
            replyPreview: generated.reply.slice(0, 1200),
            naviFailure: naviFailureResponse
          }));
          assert.ok(generated.reply !== expectedStrategy, "NAVI did not replace the previous strategy with a fresh response.");
          assert.ok(/A-01/.test(generated.reply) && /A-08/.test(generated.reply),
            "Fresh NAVI response did not contain the complete A-01 to A-08 roadmap identifiers.");
          assert.ok(generated.actions.length >= 8, `Fresh strategy rendered only ${generated.actions.length} roadmap actions.`);
          assert.ok(!/ناموفق|خطا|پایان یافته|معتبر نیست|پاسخ خالی/.test(generated.status),
            "NAVI displayed a strategy but the completeness quality gate still reported failure: " + generated.status);
          for (const id of ["C-01", "C-02", "K-01", "K-02", "K-03", "K-04", "P-01", "P-02", "P-03", "P-04", "P-05"]) {
            assert.ok(generated.reply.includes(id), `Fresh strategy omitted required identifier ${id}.`);
          }
          assert.ok((generated.reply.match(/(?:→|←|->|⟶)/g) || []).length >= 3,
            "Fresh strategy omitted the three required internal-link paths.");
        let persistedStrategy = "";
        for (let attempt = 0; attempt < 15; attempt += 1) {
          const savedResponse = await fetch(
            apiDetails.apiBase + "/managed-sites/seo-workspace?site=" + encodeURIComponent(generationSite),
            { headers: { Origin: apiDetails.origin, Authorization: "Bearer " + apiDetails.token }, cache: "no-store" }
          );
          const savedBody = await savedResponse.json().catch(() => ({}));
          persistedStrategy = String(savedBody.workspace?.strategy || "");
          if (savedResponse.ok && savedBody.success === true && persistedStrategy === generated.reply) break;
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
        assert.equal(persistedStrategy, generated.reply, "Fresh NAVI strategy was rendered but did not persist to the authenticated SEO workspace.");
        console.log("PASS: fresh NAVI strategy is persisted and can be read back before the original workspace is restored.");
          assert.ok(/۳۰|30/.test(generated.reply) && /۶۰|60/.test(generated.reply) && /۹۰|90/.test(generated.reply),
            "Fresh strategy did not cover all 30/60/90-day phases.");
          console.log("PASS: live NAVI generates a fresh 30/60/90-day strategy and renders at least eight actionable roadmap items.");
        } catch (error) {
          generationError = error;
        } finally {
          // Delete only the dedicated public test-host workspace created by this smoke run.
          // The authenticated user's original NAVA workspace is never modified.
          const cleanupResponse = await fetch(
            apiDetails.apiBase + "/managed-sites/seo-workspace?site=" + encodeURIComponent(generationSite),
            {
              method: "DELETE",
              headers: { Origin: apiDetails.origin, Authorization: "Bearer " + apiDetails.token },
              cache: "no-store"
            }
          );
          const cleanupBody = await cleanupResponse.json().catch(() => ({}));
          assert.equal(cleanupResponse.status, 200,
            `Could not clear the isolated SEO test workspace (HTTP ${cleanupResponse.status}).`);
          assert.equal(cleanupBody.success, true, "Isolated SEO test workspace cleanup was not confirmed.");
          const afterCleanupResponse = await fetch(
            apiDetails.apiBase + "/managed-sites/seo-workspace?site=" + encodeURIComponent(generationSite),
            { headers: { Origin: apiDetails.origin, Authorization: "Bearer " + apiDetails.token }, cache: "no-store" }
          );
          const afterCleanupBody = await afterCleanupResponse.json().catch(() => ({}));
          assert.equal(afterCleanupResponse.status, 200, "Could not verify isolated SEO workspace cleanup.");
          assert.equal(afterCleanupBody.workspace || null, null, "Isolated SEO test workspace still exists after cleanup.");
          console.log("PASS: isolated SEO test workspace was deleted after the run.");

          // The generation run uses a different host; verify the user's original NAVA
          // workspace directly instead of attempting a fragile write-back after a long model call.
          const originalWorkspaceSite = expectedSite || baseUrl;
          const originalResponse = await fetch(
            apiDetails.apiBase + "/managed-sites/seo-workspace?site=" + encodeURIComponent(originalWorkspaceSite),
            { headers: { Origin: apiDetails.origin, Authorization: "Bearer " + apiDetails.token }, cache: "no-store" }
          );
          const originalBody = await originalResponse.json().catch(() => ({}));
          assert.equal(originalResponse.status, 200,
            `Could not verify the original NAVA SEO workspace (HTTP ${originalResponse.status}): ${originalBody.error || ""}`);
          assert.equal(originalBody.success, true, "Original NAVA SEO workspace read-back was not confirmed.");
          assert.equal(originalBody.workspace?.strategy || "", expectedStrategy,
            "Original NAVA SEO strategy changed during the isolated generation test.");
          console.log("PASS: original NAVA SEO workspace remained unchanged during isolated live generation.");
        }
        if (generationError) throw generationError;
      } else {
        console.log("SKIP: fresh live NAVI generation is reserved for the post-merge deployment run.");
      }
    }
  }
  }
} finally {
  await context.close();
  await browser.close();
}
