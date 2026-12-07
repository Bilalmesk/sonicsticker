# Changelog

## 0.2.0 — 2026-12-07

- **Crop and zoom.** Drag the stage to choose the exact square and zoom from 1× to 4×. The encoder cuts that square from the source pixels before scaling, so the sticker contains only the chosen part. Works for video, GIF/APNG and still images.
- **Whole-image mode.** Switch Frame to “Whole” to keep the entire picture with transparent sides.
- Crop maths are exposed and unit-tested; a landscape 640×360 clip is encoded in the e2e suite after zooming and panning.
- 64 unit tests.

## 0.1.0 — 2026-12-07

The first public build.

- Web studio: video, GIF, animated WebP/APNG and still images; clip audio, uploads, mic recordings and 12 synthesised sounds; waveform trims; live stage; result preview.
- Animated WebP + Ogg/Opus encoder with WhatsApp sticker metadata, adaptive size planning and the 500 KB limit.
- Chrome MV3 side panel for WhatsApp Web with direct sending to the open chat, to yourself, or to yourself with the forward sheet.
- Website → extension handoff, pinned by the extension public key and `externally_connectable`.
- Local sticker library with favourites, search, re-send, download and clear-all.
- Light and dark themes; reduced-motion support; keyboard-operable trims.
- 56 unit tests, a real-browser encode test, extension load check, CI, Pages deploy and release packaging.
