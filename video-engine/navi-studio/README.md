# NAVI Video Studio — deterministic rebuild

This folder is the new, isolated implementation path for **Design with NAVI**.
The existing manual editor and its renderer are not modified by this rebuild.

## Non-negotiable constraints

- No generative AI, LLM, AI image API, remote inference, or model download in this path.
- All creative decisions are deterministic and local: composition rules, curated assets,
  typography, animation presets, and media supplied by the user or bundled with NAVA.
- No silent dependency on third-party CDNs for core rendering.
- Every stage must have deterministic tests and a visible render proof before the next stage begins.
- Do not connect this engine to the live UI until its isolated acceptance checks pass.

## Build sequence

1. **Graphic primitives and scene schema** — safe SVG primitives, fixed 1080×1920 canvas,
   explicit RTL text handling, palette validation, deterministic scene descriptors.
2. **Curated graphic asset library** — authored icons, illustrations, charts, backgrounds,
   and reusable visual compositions. No placeholder geometry presented as finished artwork.
3. **Persian typography system** — locally bundled, licensed fonts; measurable line wrapping,
   readable sizes, and timing derived from text length.
4. **Motion system** — named transitions and camera moves with bounded parameters.
5. **Audio system** — licensed bundled sound effects/music plus user-provided audio,
   mixing, ducking, and fades.
6. **Timeline and renderer** — deterministic scene timeline, preview, export, and validation.
7. **NAVI creative director** — rule-based selection of layouts/assets/motion/audio from the brief.
8. **Integration** — connect only the new NAVI path; preserve the manual editor.

## Stage 1 acceptance

- Pure functions only; no browser globals and no network access.
- SVG text and attributes are escaped.
- Canvas dimensions and palette are validated.
- RTL text direction is explicit.
- Unit tests cover normal input and malformed input.
- No existing production file is changed in stage 1.
