# Changelog

## 0.4.0 — 2026-12-07

- **Send from a phone.** The live studio can hand the finished WebP + Opus pair to a self-hosted companion bot. The bot links WhatsApp as a device, uploads both media files, and attaches the audio in protobuf field 26 — a real sound sticker from Android or iPhone, without an extension.
- The phone send panel lives in the existing Send dialog: bot URL, token, optional destination phone number, connection test, and send.
- `bot/` is a standalone Node/Baileys service with QR/pairing-code linking, token auth, CORS, Docker Compose and a persistent session volume. It is **self-hosted**; GitHub Pages cannot run it.
- The old Android sticker-pack approach was investigated and rejected: `ENABLE_STICKER_PACK` has no audio field, so it cannot send a sound sticker.
- 4 bot API tests, 4 phone-bot config tests (70 unit tests total), and `npm run check:phone` exercises the live UI against a mock bot.
- The extension is 0.4.0; the bot is not bundled into the extension or the static site.

## 0.3.0 — 2026-12-07

- **One shared sticker library.** The website and the Chrome side panel now read and write the same library. Creating on the live site puts the sticker in the extension library; creating in the side panel makes it appear in the website library.
- The extension's IndexedDB is the shared store. The website talks to it through the extension background (origin-isolated IndexedDB can't be opened directly by a web page).
- **One-time migration.** Existing website-only stickers are copied into the shared library on the first load with a v0.3+ extension.
- **Safe fallback.** Without the extension — or with an older extension — the website keeps using its local library. Library messages require extension 0.3.0, so older versions fall back cleanly instead of timing out.
- Removing, favouriting or clearing from either side stays in sync; the website keeps a local backup of migrated records.
- `npm run check:sync` proves both directions in a real browser.
- `npm run check:migration` proves a pre-extension website library migrates once without duplicates.
- 66 unit tests.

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
