# Third-party notices

SonicSticker is MIT licensed. It stands on a lot of open source work. The most important attribution follows.

## sound-sticker-maker

- Project: **sound-sticker-maker** by Haytham A. Salama
- Source: https://github.com/haythamasalama/sound-sticker-maker
- License: MIT

SonicSticker's sticker engine is adapted from this project. The following parts are derived from it, with modifications for SonicSticker:

- `packages/core/src/**` — animated WebP assembly, Ogg/Opus packaging, frame capture, size planning, sticker EXIF metadata.
- `apps/extension/src/page/whatsapp.ts` — the WhatsApp Web module bridge (upload the audio, send the sticker with `stickerAudio`, open the forward sheet).
- The architecture of a sound sticker as two media files in one WhatsApp message, and the extension's gating flags.

## whatsapp-sound-sticker-bot

- Project: **whatsapp-sound-sticker-bot** by Ismael Barrionuevo
- Source: https://github.com/DavidRamirez206/whatsapp-sound-sticker-bot
- License: MIT

The self-hosted companion bot's server-side send path (`bot/src/send.js` and `bot/src/sticker-audio-patch.js`) is adapted from this project: upload the Ogg/Opus audio and the WebP sticker, encode an `AudioMessage`, attach it to `StickerMessage` in protobuf field 26, and relay the message through Baileys.

Attribution and permission notice:

```text
Portions of bot/src/send.js and bot/src/sticker-audio-patch.js
Copyright (c) 2026 Ismael Barrionuevo
Licensed under the MIT License (the full MIT text is below).
```

The wire-format research in the public `wa-sound-sticker` project by alkhrzmy also informed the bot and the documentation. No code from that project is copied.

## Android sticker-pack research

The old “Add to WhatsApp” Android apps use the official `ENABLE_STICKER_PACK` content-provider API (WhatsApp/stickers, `whatsapp_stickers_plus`). That path adds silent WebP packs and has no audio field; no code from those apps is used in SonicSticker. It is documented as a rejected approach in `docs/ARCHITECTURE.md`.

## MIT license for sound-sticker-maker

```text
MIT License

Copyright (c) 2026 Haytham A. Salama

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Runtime and build dependencies

- React, React DOM, Vite — MIT
- Tailwind CSS — MIT
- lucide-react — ISC
- JSZip — MIT or GPL-3.0; SonicSticker uses it under the MIT option
- idb-keyval — Apache-2.0
- Space Grotesk and Instrument Sans (via Fontsource) — SIL Open Font License 1.1
- Playwright (development) — Apache-2.0
- sharp (development) — Apache-2.0

## WhatsApp

WhatsApp and the WhatsApp logo are trademarks of Meta Platforms, Inc. SonicSticker is not affiliated with, endorsed by or supported by WhatsApp or Meta.

Sound sticker research and the on-wire details were informed by real stickers and by the public write-up in the WA-audio-stickers project. No code from that project (PolyForm Noncommercial) is used here.
