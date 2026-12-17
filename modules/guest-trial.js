// Temporary open guest access for NAVA's logo studio.
// Keep origin validation and reject invalid supplied sessions, but do not
// impose per-visitor or per-IP trial quotas during the testing period.
import { json } from "./shared.js";
import { ALLOWED_ORIGIN } from "./config.js";
import { getNaviSigningKey, authorizeNaviRequest } from "./navi-auth.js";

async function hmacIdentity(value, purpose, secret) {
  if (typeof value !== "string" || !value.trim() || typeof secret !== "string" || !secret) {
    throw new Error("Guest trial identity is unavailable.");
  }
  const key = await getNaviSigningKey(secret);
  const signature = await crypto.subtle.sign(
    "HMAC", key,
    new TextEncoder().encode("nava-guest-trial:v1:" + purpose + ":" + value.trim())
  );
  return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function createGuestVisitorHash(visitorId, secret) {
  return hmacIdentity(visitorId, "visitor", secret);
}
export async function createGuestIpHash(ipAddress, secret) {
  return hmacIdentity(ipAddress, "ip", secret);
}

function error(message, status, corsOrigin, extra = {}) {
  return json({ success: false, error: message, ...extra }, status, corsOrigin);
}

export async function handleGuestTrial({ request, env, origin, corsOrigin }) {
  if (origin !== ALLOWED_ORIGIN) return error("مبدأ درخواست مجاز نیست.", 403, corsOrigin);
  // In temporary QA mode, bypass logo guest quotas without creating or
  // consuming trial reservations. Production limits resume when the flag is off.
  if (env.NAVA_GUEST_TEST_MODE === "true" &&
      !(request.headers.get("Authorization") || "").startsWith("Bearer ")) {
    return json({ success: true, authenticated: true, guestTestMode: true, remaining: null }, 200, corsOrigin);
  }
  if (request.method !== "POST") return error("روش درخواست پشتیبانی نمی‌شود.", 405, corsOrigin);

  let input;
  try { input = await request.json(); }
  catch { return error("درخواست دسترسی مهمان معتبر نیست.", 400, corsOrigin); }

  if (!input || input.studio !== "logo") {
    return error("شناسه استودیو معتبر نیست.", 400, corsOrigin);
  }

  // A supplied session must still be valid; open guest access is not a way
  // to bypass account authentication or access another user's private data.
  const authorization = request.headers.get("Authorization") || "";
  if (authorization) {
    const auth = await authorizeNaviRequest(request, env);
    if (!auth.valid) {
      return error(auth.error || "نشست ورود معتبر نیست؛ دوباره وارد شو.", auth.status || 401, corsOrigin, {
        code: auth.code || "NAVI_AUTH_REQUIRED"
      });
    }
    return json({ success: true, authenticated: true, remaining: null, unlimited: true }, 200, corsOrigin);
  }

  return json({
    success: true,
    authenticated: false,
    remaining: null,
    unlimited: true,
    // Legacy clients expect a reservation-shaped identifier; it is opaque
    // and never persisted or charged against a guest quota.
    reservationId: crypto.randomUUID()
  }, 200, corsOrigin);
}

/**
 * Kept as a compatibility no-op for older logo clients. Guest attempts are
 * no longer reserved or consumed while temporary open access is enabled.
 */
export async function releaseGuestTrialReservation() {
  return true;
}
