# NAVA Illustration Asset Pack

A locally hosted, reusable set of 37 transparent PNG illustrations for NAVA's graphic/video compositions.

## Source and license
- Source: Microsoft Fluent Emoji — https://github.com/microsoft/fluentui-emoji
- Pinned upstream commit: `1ffb34c752ecf5d402f04cfb4b392c77f57c54bc`
- License: MIT (see `LICENSE.txt`)
- Original 3D PNG assets are retained as PNG files; no SVG, external runtime fetch, or model dependency.

## Included coverage
Food and produce, health/science, fitness, time, animals, nature, geography, technology, education, media, ideas, and business.

## Use
Read `manifest.json` for stable semantic IDs, Persian labels, categories, and repository-relative paths. Resolve the selected asset against the app's static asset base URL; do not hardcode a separate illustration per topic. Use contain/object-fit:contain to preserve the transparent illustration bounds. Keep the text layer separate from the image layer.

## Attribution
Illustrations are from Microsoft Fluent Emoji. The upstream project is licensed under the MIT License. NAVA's local copies are pinned to the upstream commit above.
