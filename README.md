<div align="center">
  <img src="apps/web/public/icon-192.png" width="88" alt="SonicSticker icon" />
  <h1>SonicSticker</h1>
  <p><strong>WhatsApp stickers that make noise.</strong><br />Turn a clip, GIF or photo plus any sound into a sound sticker — then send it from WhatsApp Web.</p>
  <p>
    <a href="https://bilalmesk.github.io/sonicsticker/"><img alt="Open the studio" src="https://img.shields.io/badge/open_the_studio-live-d9ff43?style=for-the-badge&labelColor=0b0d0c" /></a>
    <a href="https://github.com/Bilalmesk/sonicsticker/releases/latest"><img alt="Download the extension" src="https://img.shields.io/github/v/release/Bilalmesk/sonicsticker?style=for-the-badge&label=extension&color=ff6b45&labelColor=0b0d0c" /></a>
  </p>
  <p>
    <a href="https://github.com/Bilalmesk/sonicsticker/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Bilalmesk/sonicsticker/actions/workflows/ci.yml/badge.svg" /></a>
    <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-0b0d0c" /></a>
    <img alt="Chrome 116+" src="https://img.shields.io/badge/Chrome-116%2B-d9ff43?labelColor=0b0d0c" />
  </p>
</div>

![SonicSticker landing page](docs/screenshots/landing.png)

## What it is

SonicSticker is a local-first studio for **WhatsApp sound stickers**: animated stickers that carry a short audio track and play when tapped. It exists in two forms:

- **The web studio** — a complete maker at [bilalmesk.github.io/sonicsticker](https://bilalmesk.github.io/sonicsticker/). Drop a file, choose a sound, trim it, make the sticker, download it, or hand it to the extension to send.
- **The Chrome side panel** — lives next to the chat on [web.whatsapp.com](https://web.whatsapp.com). It makes the sticker and sends it into the open conversation using WhatsApp Web’s own sticker path.

Everything is encoded on your device. There is no account, no upload server and no analytics.

## What you can do

| | |
| --- | --- |
| **Any picture** | MP4, WebM, MOV, GIF, animated WebP, APNG, PNG, JPG. Cropped square with a live preview. |
| **Crop + zoom** | Drag the stage and zoom from 1× to 4×; only the chosen square is encoded, cut from the source pixels. “Whole” keeps the entire frame. |
| **Any sound** | Keep the clip’s own audio, upload MP3/WAV/M4A/OGG, record your mic, or use the twelve built-in sounds. |
| **Precise trims** | Drag the handles on the waveform and the clip timeline. Ten seconds is the sweet spot; thirty is the ceiling. |
| **See it first** | Tap the stage to hear the exact sound range. The finished sticker previews as an animated WebP. |
| **Send it home** | Send to the open chat, message yourself, or message yourself and open WhatsApp’s forward sheet. |
| **Keep a library** | Every sticker is saved on your device with favourites, search, download and re-send. |
| **Shared library** | With the v0.3+ extension installed, the website and the side panel read and write the **same** sticker library. Existing web stickers are copied into it on first load. |
| **Send from a phone** | A self-hosted companion bot links WhatsApp as a device and sends the real sticker from the live studio on a phone. No extension needed; it does need a small server. |
| **Light + dark** | A warm paper-and-ink theme with an electric lime stage, or the same thing after dark. |
| **Local-first** | The WebP and Opus files are made in your browser. Only the finished sticker goes to WhatsApp, when you press send. |

![The studio with a finished sticker](docs/screenshots/studio-result.png)

![Choosing the exact crop on the stage](docs/screenshots/studio-crop.png)

## Make one in the browser

1. Open **[bilalmesk.github.io/sonicsticker](https://bilalmesk.github.io/sonicsticker/)** in a recent Chrome, Edge or Brave.
2. Drop a clip, GIF or photo on the stage.
3. Pick a sound — the clip’s audio, a file, your mic, or the house pack.
4. Crop and zoom the picture, trim the sound, then press **Create sticker**.
5. Tap the result to hear it. Download the `.webp` + `.ogg` pair, the `.zip`, or send it if the extension is installed.

The web studio only *sends* when the extension is installed. Without it, everything up to the download still works.

## Install the extension

The extension is not on the Chrome Web Store. It ships as a zip you load unpacked, which keeps the permissions auditable.

1. Download `sonicsticker-<version>.zip` from the [latest release](https://github.com/Bilalmesk/sonicsticker/releases/latest) and unzip it somewhere permanent.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder.
4. Pin **SonicSticker** from the puzzle-piece menu, open [web.whatsapp.com](https://web.whatsapp.com), sign in, and open the chat where the sticker should go.
5. Click the SonicSticker icon to open the side panel. Make a sticker and press **Send to WhatsApp**.

**Version 0.3.0 and later share their library with the web studio.** Load the extension, reload the site, and stickers made in either place appear in both. The first reload after installing copies your existing website-only stickers into the shared library. Without the extension, the site keeps a local-only library. Both stay on this device; nothing is uploaded.

## Send from a phone

Phones cannot install the Chrome extension. The old Android sticker apps use WhatsApp's **sticker-pack import** intent, but that format cannot carry audio. To send a real sound sticker from a phone, use the **companion bot** in [`bot/`](bot/README.md): it links WhatsApp as a device (like WhatsApp Web) and sends the WebP + Opus pair through the same protobuf path.

1. Run the bot on a computer, Raspberry Pi or small VPS: `cd bot && npm install && npm start`.
2. Scan its QR in your phone's WhatsApp → **Linked devices**, or use its pairing code.
3. Expose it over HTTPS (a Cloudflare Tunnel is enough) and copy the URL + token.
4. In the live studio, press **Send to WhatsApp** → **Send from this phone**, paste the URL and token, test, and send.

It is self-hosted and single-account. Do not share the bot URL/token; it sends from the linked account. A secondary number is safer. The full guide is in [bot/README.md](bot/README.md).

![The phone companion-bot setup in the Send dialog](docs/screenshots/phone-send.png)

Chrome 116 or newer is required (the side panel API). Firefox is not supported.

<div align="center">
  <img src="docs/screenshots/panel.png" width="390" alt="The SonicSticker side panel" />
</div>

### Send options

- **The open chat** — straight into the conversation on screen.
- **Message yourself** — lands in your own chat, ready to keep.
- **Myself, then forward** — sends to your chat and opens WhatsApp’s native forward sheet, often the fastest way to hit several groups.

## The honest bits

- **Unofficial.** WhatsApp has no public API for sound stickers. The extension uses WhatsApp Web’s internal modules, the same path WhatsApp’s own sticker editor uses. The phone companion bot uses a linked-device client and the same sticker-audio field. WhatsApp can change either at any time. Using unofficial tools can carry account risk; don’t use this for spam and don’t point it at an account you cannot afford to lose.
- **The recipient needs a recent WhatsApp.** Sound stickers are rolling out. On older versions the sticker arrives and animates, but stays silent.
- **Limits.** 512×512, ≤ 500 KB sticker, ≤ 1 MB sound, 30 s maximum. Long, high-motion clips get fewer frames so they still fit.
- **The sound is a separate track.** The WebP does not contain the audio. The message wraps both media items together, which is why the sticker is downloaded as a pair.

## How it works

```
video / GIF / photo ──► frames ──► animated WebP (≤ 500 KB)
sound ───────────────► 48 kHz PCM ──► Ogg / Opus (≤ 1 MB)
                                  │
           WhatsApp sticker message with stickerAudio
                                  │
        open chat ────────────────┴──────────────► WhatsApp Web
```

The engine captures frames with `<video>` seeks or WebCodecs `ImageDecoder`, encodes each frame to WebP with `OffscreenCanvas`, joins them into an animated WebP with WhatsApp EXIF metadata, encodes mono Opus with WebCodecs `AudioEncoder`, and wraps the packets in a hand-built Ogg container. The extension uploads the audio as media, then sends the WebP as a sticker with the uploaded audio attached. More detail in [docs/SENDING.md](docs/SENDING.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Development

Requirements: **Node 22.12+** (Node 24 recommended), npm 10+, and FFmpeg only if you want to regenerate the e2e fixtures or screenshots.

```bash
git clone https://github.com/Bilalmesk/sonicsticker.git
cd sonicsticker
npm install

npm run dev            # web studio at http://127.0.0.1:5173
npm run typecheck      # TypeScript across the workspace
npm test               # 70 unit tests
npm run test:bot       # companion bot API tests (4)
npm run build          # static site + extension
```

Load the extension while developing:

```bash
npm run build:extension
# chrome://extensions → Developer mode → Load unpacked → apps/extension/dist
```

The fixed extension ID comes from the public `key` in [apps/extension/manifest.json](apps/extension/manifest.json). It is `hfphpgljahkhnfbplpaegpggnmdpphlg`; the website uses that ID to hand stickers to the extension. If you change the key, update [`apps/web/src/lib/adapter.ts`](apps/web/src/lib/adapter.ts) and the `externally_connectable` origin list.

### Tests

```bash
npm test                          # engine format tests + studio helpers
npm run fixtures                  # ffmpeg: a 2.2 s clip, a tone, a still
npm run e2e                       # Playwright: real Chrome encodes a video and a photo
npm run check:extension           # loads the unpacked extension and renders the side panel
npm run check:bridge              # website → extension handshake (build web first)
npm run check:sync                # create on web → see in extension → create there → see on web
npm run check:migration           # local site stickers → install extension → migrated once
npm run check:phone               # mock companion bot → phone send UI
```

The e2e test runs a real browser encode: it uploads `clip.mp4`, waits for the animated WebP + Opus pair, opens the result, checks the send dialog, and verifies it autosaved to IndexedDB. A second spec crops and zooms a **landscape** clip (640×360) before encoding, checks the crop maths in the UI, and exercises the whole-image mode. `npm run check:sync` loads the extension, creates a sticker on the built site, confirms it appears in the side-panel library, creates a second one there, and confirms the website lists both.

### Project layout

```
apps/
  web/             React landing page and online studio
  extension/       Chrome MV3 side panel + WhatsApp page bridge
bot/               Self-hosted Node/Baileys companion bot for sending from a phone
packages/
  core/            Sticker engine (adapted from sound-sticker-maker, MIT)
  studio/          Shared React studio, sound pack, library, adapters
scripts/           Build, icon, fixture, screenshot and release helpers
docs/              Architecture, sending, design and QA notes
```

## Privacy

No SonicSticker servers. Files are read and encoded in the browser. The library is IndexedDB on your device. The extension requests access to `web.whatsapp.com` only, plus `storage` for settings and the side panel. Read [PRIVACY.md](PRIVACY.md) for the full picture.

## Credits

The sticker engine and the WhatsApp Web bridge are adapted from **[sound-sticker-maker](https://github.com/haythamasalama/sound-sticker-maker)** by Haytham A. Salama, MIT licensed. The detailed on-wire research in the community, including the WA-audio-stickers write-up, made the format understandable. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

SonicSticker is not affiliated with, endorsed by or supported by WhatsApp or Meta.

## License

[MIT](LICENSE) © 2026 Bilalmesk
