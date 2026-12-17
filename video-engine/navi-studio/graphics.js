const WIDTH = 1080;
const HEIGHT = 1920;

const DEFAULT_PALETTE = Object.freeze({
  background: "#10152B",
  surface: "#1B2342",
  primary: "#7657E8",
  secondary: "#28B8B0",
  highlight: "#F3B84B",
  text: "#FFFFFF",
  muted: "#C7CBE0"
});
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function escapeHtml(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function number(value, fallback, min, max) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
function color(value, fallback) {
  return typeof value === "string" && COLOR_PATTERN.test(value) ? value : fallback;
}
export function createPalette(overrides = {}) {
  return Object.freeze(Object.fromEntries(Object.entries(DEFAULT_PALETTE)
    .map(([key, fallback]) => [key, color(overrides[key], fallback)])));
}
export function graphicDocument({ title = "NAVA video scene", width = WIDTH, height = HEIGHT, palette = {} } = {}) {
  const p = createPalette(palette);
  const w = Math.round(number(width, WIDTH, 240, 3840));
  const h = Math.round(number(height, HEIGHT, 240, 3840));
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
:root{--bg:${p.background};--surface:${p.surface};--primary:${p.primary};--secondary:${p.secondary};--highlight:${p.highlight};--text:${p.text};--muted:${p.muted}}
*{box-sizing:border-box}
html,body{margin:0;width:100%;height:100%;background:var(--bg);font-family:Tahoma,Arial,sans-serif}
.nava-frame{position:relative;width:${w}px;height:${h}px;overflow:hidden;isolation:isolate;color:var(--text);background:radial-gradient(ellipse at 84% 14%,color-mix(in srgb,var(--primary) 34%,transparent),transparent 35%),linear-gradient(145deg,#1a2042,var(--bg) 70%);direction:rtl}
.nava-orb{position:absolute;border-radius:50%;filter:blur(1px);pointer-events:none}
.nava-orb--one{width:46%;aspect-ratio:1;top:-9%;right:-12%;background:radial-gradient(circle at 35% 35%,var(--primary),transparent 68%);opacity:.45}
.nava-orb--two{width:58%;aspect-ratio:1;bottom:-20%;left:-18%;background:radial-gradient(circle at 55% 45%,var(--secondary),transparent 68%);opacity:.22}
.nava-content{position:absolute;inset:24% 6% 20%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:2.4rem;padding:5rem;border:2px solid rgba(255,255,255,.12);border-radius:3rem;background:linear-gradient(145deg,rgba(255,255,255,.12),rgba(255,255,255,.035));box-shadow:0 2rem 5rem rgba(0,0,0,.28);backdrop-filter:blur(1.5rem)}
.nava-title{max-width:100%;margin:0;font-size:clamp(3rem,7vw,5.4rem);line-height:1.5;font-weight:800;letter-spacing:-.035em;text-wrap:balance}
.nava-subtitle{max-width:90%;margin:0;color:var(--muted);font-size:2.6rem;line-height:1.8;font-weight:500}
.nava-emblem{width:13rem;aspect-ratio:1;border-radius:2.8rem;display:grid;place-items:center;background:linear-gradient(145deg,var(--primary),#4630a5);box-shadow:0 1.5rem 3rem rgba(0,0,0,.28),inset 0 2px 1px rgba(255,255,255,.35);transform:rotate(-7deg)}
.nava-emblem:before{content:"";width:38%;aspect-ratio:1;border:1.2rem solid var(--highlight);border-radius:50%;box-shadow:0 0 2.5rem color-mix(in srgb,var(--highlight) 45%,transparent)}
@media(prefers-reduced-motion:no-preference){.nava-orb--one{animation:float-one 8s ease-in-out infinite alternate}.nava-orb--two{animation:float-two 10s ease-in-out infinite alternate}}
@keyframes float-one{to{transform:translate(-3%,5%) scale(1.06)}}
@keyframes float-two{to{transform:translate(5%,-4%) scale(1.04)}}
</style>
</head>
<body><main class="nava-frame" aria-label="${escapeHtml(title)}"><div class="nava-orb nava-orb--one"></div><div class="nava-orb nava-orb--two"></div><section class="nava-content"><div class="nava-emblem" aria-hidden="true"></div><h1 class="nava-title">${escapeHtml(title)}</h1><p class="nava-subtitle">طراحی گرافیکی و تدوین با امکانات داخلی NAVA</p></section></main></body>
</html>`;
}
export function composeScene({ title = "عنوان ویدئو", subtitle = "", palette: overrides = {} } = {}) {
  const palette = createPalette(overrides);
  const markup = graphicDocument({ title, palette }).replace(
    '<p class="nava-subtitle">طراحی گرافیکی و تدوین با امکانات داخلی NAVA</p>',
    `<p class="nava-subtitle">${escapeHtml(subtitle)}</p>`
  );
  return Object.freeze({ width: WIDTH, height: HEIGHT, markup, palette, format: "html-css" });
}
export const GRAPHIC_CANVAS = Object.freeze({ width: WIDTH, height: HEIGHT });
