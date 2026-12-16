import { json } from "./shared.js";
import { authorizeNaviRequest } from "./navi-auth.js";

const MAX_TEXT = 5000;
const MODEL = "minimax/speech-2.8-turbo";
const VOICES = new Set([
  "Persian_male_1_v1",
  "Persian_female_1_v1"
]);

export async function handleSpeechRoute({ request, env, url, corsOrigin }) {
  if (url.pathname !== "/speech/tts") return null;
  if (request.method !== "POST") {
    return json({ success: false, error: "روش درخواست پشتیبانی نمی‌شود." }, 405, corsOrigin);
  }

  const auth = await authorizeNaviRequest(request, env);
  if (!auth.valid) {
    return json({ success: false, error: auth.error, code: auth.code }, auth.status, corsOrigin);
  }
  if (!env.AI || typeof env.AI.run !== "function") {
    return json({ success: false, error: "سرویس تولید گفتار روی Worker فعال نیست." }, 503, corsOrigin);
  }

  let input;
  try { input = await request.json(); }
  catch { return json({ success: false, error: "درخواست گفتار معتبر نیست." }, 400, corsOrigin); }

  const text = String(input?.text || "").trim();
  if (!text || text.length > MAX_TEXT) {
    return json({ success: false, error: "متن گفتار باید بین ۱ تا ۵۰۰۰ نویسه باشد." }, 400, corsOrigin);
  }

  const voice = VOICES.has(input?.voice) ? input.voice : "Persian_female_1_v1";
  const speed = Math.min(1.25, Math.max(0.75, Number(input?.speed) || 0.95));
  const emotion = ["happy", "sad", "angry", "fearful", "disgusted", "surprised", "calm", "fluent"].includes(input?.emotion)
    ? input.emotion : "fluent";

  try {
    const generated = await env.AI.run(MODEL, {
      text,
      voice_id: voice,
      speed,
      pitch: 0,
      volume: 1,
      emotion,
      format: "mp3"
    });

    const audioUrl = generated?.result?.audio || generated?.audio;
    let audioHost = "";
    try { audioHost = new URL(audioUrl).hostname; } catch {}
    if (typeof audioUrl !== "string" || !/^https:\/\//i.test(audioUrl) || !audioHost.endsWith(".r2.dev")) {
      console.error("[TTS] Provider returned no audio URL", generated?.state || "unknown");
      return json({ success: false, error: "سرویس گفتار فایل صوتی برنگرداند." }, 502, corsOrigin);
    }

    const audioResponse = await fetch(audioUrl);
    if (!audioResponse.ok) {
      console.error("[TTS] Audio download failed", audioResponse.status);
      return json({ success: false, error: "دریافت فایل صوتی تولیدشده ناموفق بود." }, 502, corsOrigin);
    }
    const contentType = audioResponse.headers.get("Content-Type") || "audio/mpeg";
    if (!contentType.toLowerCase().includes("audio")) {
      return json({ success: false, error: "خروجی سرویس، فایل صوتی معتبر نیست." }, 502, corsOrigin);
    }
    const bytes = await audioResponse.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > 20 * 1024 * 1024) {
      return json({ success: false, error: "حجم فایل صوتی نامعتبر یا بیش از حد مجاز است." }, 502, corsOrigin);
    }

    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(bytes.byteLength),
        "Access-Control-Allow-Origin": corsOrigin,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    console.error("[TTS] Generation failed:", String(error?.message || error).slice(0, 300));
    return json({ success: false, error: "تولید گفتار ناموفق بود؛ سرویس گفتار یا سهمیه آن را بررسی کنید." }, 502, corsOrigin);
  }
}
