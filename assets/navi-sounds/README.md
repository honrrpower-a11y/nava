# NAVI Sound Effects

Ten locally hosted OGG sound effects for NAVI video scenes, covering interface clicks, confirmations, alerts, computer processing, robot/system ambience, digital transitions, AI activation, web beeps, and social/message notifications.

## Sources and licenses

All source sounds are by Kenney and are released under Creative Commons Zero (CC0 1.0), permitting personal and commercial use. Attribution is optional but appreciated.

- [Interface Sounds](https://kenney.nl/assets/interface-sounds) — CC0
- [Sci-fi Sounds](https://kenney.nl/assets/sci-fi-sounds) — CC0
- [Digital Audio](https://kenney.nl/assets/digital-audio) — CC0
- License: https://creativecommons.org/publicdomain/zero/1.0/

The OGG files in this folder are normalized copies of the pack sounds. Original asset filenames are recorded in `manifest.json`.

## Runtime

`manifest.json` is the source of truth for sound IDs, Persian labels, categories, paths, and source pack metadata. The video renderer loads only the clips needed by the current scene plan, decodes them through Web Audio, and mixes them into preview and MP4 export. If a sound asset cannot load, the existing synthesized fallback remains active.

## Attribution

Sound effects by Kenney (kenney.nl), CC0 1.0. Attribution is not required.
