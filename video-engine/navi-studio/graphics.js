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

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function finiteNumber(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function safeColor(value, fallback) {
  return typeof value === "string" && COLOR_PATTERN.test(value) ? value : fallback;
}

export function createPalette(overrides = {}) {
  const palette = {};
  for (const [key, fallback] of Object.entries(DEFAULT_PALETTE)) palette[key] = safeColor(overrides[key], fallback);
  return Object.freeze(palette);
}

export function svgStart({ width = WIDTH, height = HEIGHT, title = "NAVA video scene" } = {}) {
  const w = Math.round(finiteNumber(width, WIDTH, 240, 3840));
  const h = Math.round(finiteNumber(height, HEIGHT, 240, 3840));
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeXml(title)}">`,
    "<defs>",
    '<linearGradient id="nava-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#171C3B"/><stop offset="1" stop-color="#0B1022"/></linearGradient>',
    '<filter id="nava-shadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="18"/></filter>',
    "</defs>"
  ].join("");
}

export function svgEnd() { return "</svg>"; }

export function background(palette = DEFAULT_PALETTE, variant = "gradient") {
  const colors = createPalette(palette);
  if (variant === "solid") return `<rect width="${WIDTH}" height="${HEIGHT}" fill="${colors.background}"/>`;
  return [
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="${colors.background}"/>`,
    `<circle cx="930" cy="250" r="340" fill="${colors.primary}" opacity=".16"/>`,
    `<circle cx="110" cy="1580" r="390" fill="${colors.secondary}" opacity=".10"/>`,
    `<path d="M0 1220 C260 1080 430 1430 690 1260 S980 1180 1080 1260 V1920 H0Z" fill="${colors.surface}" opacity=".72"/>`
  ].join("");
}

export function roundedPanel({ x, y, width, height, fill, radius = 32, opacity = 1 } = {}) {
  const px = finiteNumber(x, 0, -500, WIDTH + 500), py = finiteNumber(y, 0, -500, HEIGHT + 500);
  const w = finiteNumber(width, 100, 1, WIDTH + 1000), h = finiteNumber(height, 100, 1, HEIGHT + 1000);
  const r = finiteNumber(radius, 32, 0, 160), color = safeColor(fill, DEFAULT_PALETTE.surface);
  const alpha = finiteNumber(opacity, 1, 0, 1);
  return `<rect x="${px}" y="${py}" width="${w}" height="${h}" rx="${r}" fill="${color}" opacity="${alpha}"/>`;
}

export function circle({ cx, cy, radius, fill, opacity = 1 } = {}) {
  const x = finiteNumber(cx, 0, -1000, WIDTH + 1000), y = finiteNumber(cy, 0, -1000, HEIGHT + 1000);
  const r = finiteNumber(radius, 24, 0, 1000), color = safeColor(fill, DEFAULT_PALETTE.primary);
  const alpha = finiteNumber(opacity, 1, 0, 1);
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${alpha}"/>`;
}

export function line({ x1, y1, x2, y2, stroke, strokeWidth = 8, opacity = 1 } = {}) {
  const v = [x1, y1, x2, y2].map(n => finiteNumber(n, 0, -1000, 5000));
  const color = safeColor(stroke, DEFAULT_PALETTE.secondary);
  const width = finiteNumber(strokeWidth, 8, 1, 100), alpha = finiteNumber(opacity, 1, 0, 1);
  return `<path d="M${v[0]} ${v[1]} L${v[2]} ${v[3]}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${alpha}"/>`;
}

export function textBlock({ x = 540, y = 500, text = "", size = 64, fill, weight = 700, anchor = "middle", direction = "rtl", maxWidth = 900, family = "Tahoma, Arial, sans-serif" } = {}) {
  const px = finiteNumber(x, 540, -1000, 5000), py = finiteNumber(y, 500, -1000, 5000);
  const fontSize = finiteNumber(size, 64, 18, 180), width = finiteNumber(maxWidth, 900, 80, WIDTH);
  const color = safeColor(fill, DEFAULT_PALETTE.text);
  const fontWeight = [400, 500, 600, 700, 800, 900].includes(Number(weight)) ? Number(weight) : 700;
  const textAnchor = ["start", "middle", "end"].includes(anchor) ? anchor : "middle";
  const dir = direction === "ltr" ? "ltr" : "rtl";
  return `<text x="${px}" y="${py}" fill="${color}" font-family="${escapeXml(family)}" font-size="${fontSize}" font-weight="${fontWeight}" text-anchor="${textAnchor}" direction="${dir}" unicode-bidi="plaintext" data-max-width="${width}">${escapeXml(text)}</text>`;
}

export function composeScene({ title, subtitle = "", palette: overrides = {}, variant = "gradient" } = {}) {
  const palette = createPalette(overrides);
  const markup = [
    svgStart({ title: title || "NAVA video scene" }), background(palette, variant),
    roundedPanel({ x: 64, y: 500, width: 952, height: 800, fill: palette.surface, radius: 48, opacity: .94 }),
    textBlock({ x: 540, y: 790, text: title || "عنوان ویدئو", size: 82, fill: palette.text, maxWidth: 900 }),
    textBlock({ x: 540, y: 910, text: subtitle, size: 42, fill: palette.muted, weight: 500, maxWidth: 860 }),
    circle({ cx: 540, cy: 1120, radius: 90, fill: palette.primary }),
    circle({ cx: 540, cy: 1120, radius: 34, fill: palette.highlight }), svgEnd()
  ].join("");
  return Object.freeze({ width: WIDTH, height: HEIGHT, markup, palette });
}

export const GRAPHIC_CANVAS = Object.freeze({ width: WIDTH, height: HEIGHT });
