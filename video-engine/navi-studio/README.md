# NAVI Video Studio — deterministic rebuild

This is an isolated implementation path for **Design with NAVI**. The existing manual editor and production renderer must remain untouched until the new path is accepted.

## Non-negotiable constraints

- No generative AI, LLM, AI image API, remote inference, or model download in this path.
- Build graphic scenes with **HTML and CSS**, not SVG.
- Use authored HTML elements, CSS gradients, masks, borders, shadows, pseudo-elements, typography, and layered compositions.
- No third-party CDN dependency for core rendering.
- User images and local media can be composed as HTML/CSS layers; do not claim CSS can synthesize arbitrary photorealistic imagery.
- Every stage needs deterministic tests and a rendered visual proof before the next stage.
- Do not connect this engine to the live UI until isolated acceptance checks pass.

## Build sequence

1. **HTML/CSS scene foundation** — fixed 1080×1920 canvas, safe HTML escaping, RTL layout, validated palette, deterministic scene descriptors.
2. **Designed graphic library** — subject-specific illustrations and polished reusable components built from HTML/CSS, not primitive placeholder shapes.
3. **Persian typography** — locally bundled and properly licensed fonts, measurable line wrapping, readable sizes, and reading-time-aware timing.
4. **Motion system** — named CSS transitions and camera moves with bounded parameters.
5. **Audio system** — licensed local sound effects/music and user-provided audio, mixing, ducking, and fades.
6. **Timeline and renderer** — deterministic scene timeline, preview, export, and validation.
7. **NAVI creative director** — rule-based selection of compositions, assets, motion, and audio from the brief.
8. **Integration** — connect only the new NAVI path; preserve the manual editor.

## Stage 1 acceptance

- Pure functions only; no browser globals and no network access.
- Output is HTML/CSS only; no SVG tags or SVG path drawing.
- HTML text is escaped and document direction is explicitly RTL.
- Canvas dimensions and palette are validated.
- Unit tests cover normal and malformed input.
- No existing production file is changed.
- Stage 1 is a technical foundation, not a claim of finished visual quality.
