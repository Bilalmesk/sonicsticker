# Architecture

SonicSticker is a static website, a shared React studio, a browser-only media engine, and a Chrome MV3 extension.

```
┌─────────────────────────────┐      ┌──────────────────────────────┐
│ apps/web                    │      │ apps/extension               │
│ landing + <Studio/>         │      │ side panel (same <Studio/>)  │
│ web adapter                 │      │ panel adapter                │
└──────────────┬──────────────┘      └──────────────┬───────────────┘
               │ chrome.runtime.sendMessage          │ chrome.tabs.sendMessage
               ▼                                     ▼
┌─────────────────────────────┐      ┌──────────────────────────────┐
│ packages/studio             │      │ background (MV3)             │
│ state, trims, library,      │      │ content relay (isolated)     │
│ presets, adapters           │      │ page bridge (MAIN world)     │
└──────────────┬──────────────┘      └──────────────┬───────────────┘
               │                                     │ window.postMessage
               ▼                                     ▼
┌─────────────────────────────┐      ┌──────────────────────────────┐
│ packages/core               │      │ web.whatsapp.com             │
│ frames → WebP, PCM → Ogg    │      │ WAWeb modules                │
└─────────────────────────────┘      └──────────────────────────────┘
```

## The engine (`packages/core`)

`createSoundSticker(request)` takes a visual source (video slice, animation or still), an audio range, crop mode, fit mode and metadata, and returns `{ webp, audio, side, fps, frames, quality, seconds, soundSha256 }`.

1. **Audio.** Decode with `OfflineAudioContext`, render the selected range to mono 48 kHz PCM, add an 8 ms fade at separate cuts, encode with WebCodecs `AudioEncoder` (Opus), wrap the packets in a hand-built Ogg container. The bitrate drops on long clips to stay under 1 MB.
2. **Frames.** Videos are captured by seeking a `<video>` to the middle of each frame slot. GIF/WebP/APNG use WebCodecs `ImageDecoder`; stills use `createImageBitmap`. Each frame is drawn into a 512-class square (cover or contain), or cut from an exact square `CropRect` in source pixels when the user has cropped. Each frame is fingerprinted at 32×32 and identical neighbouring frames are merged.
3. **Planning.** Candidate `(side, fps)` pairs are tried smooth-first. A sample of frames is encoded at several qualities to estimate bytes-per-frame, then the first full encode under the target wins. If the real file exceeds 500 KB, quality steps down and the next pair is tried.
4. **Muxing.** Each canvas WebP is reduced to its `VP8/VP8L/ALPH` payload, wrapped in `ANMF` chunks with durations, and assembled into an animated WebP. An EXIF TIFF tag `0x5741` carries WhatsApp sticker JSON, including the pack id, name, author, emoji and `sound-sha256`.
5. **Ogg.** The Ogg muxer writes the OpusHead/OpusTags pages, 50 packets per page, correct CRCs and granule positions. No external WebAssembly encoder is needed.

The engine has no React or DOM-UI dependency. It does need a browser with WebCodecs, OffscreenCanvas and `AudioEncoder` (Chrome/Edge/Brave 116+).

### Why 500 KB?

WhatsApp’s sticker guidelines cap animated stickers at 500 KB and the server rejects larger files. Audio is a separate media item with a 1 MB cap. The planner targets 460 KB so a full encode rarely needs a second pass.

## The studio (`packages/studio`)

- `useStudio` owns source/sound/trims/settings/result and calls the engine.
- `useRecorder` wraps `getUserMedia` + `MediaRecorder`, with a 30 s cap and cleanup.
- `presets.ts` synthesises 12 short sounds with an `OfflineAudioContext`, normalises them and encodes WAV in memory. No samples are shipped.
- `audio-preview.ts` keeps a lazily-created `AudioContext` and an `AudioBuffer` cache for auditioning.
- `library.ts` stores `SavedSticker` records (including Blobs) in IndexedDB via `idb-keyval`.
- `download.ts` makes individual files or a zip with `project.json` and a read-me.
- `useStudio` persists settings in `localStorage`.
- `SendDialog` and `LibraryPanel` use a `WhatsAppAdapter` interface so the same UI runs on the website and in the extension.

## The website (`apps/web`)

The landing page contains the full studio, not a demo. Its adapter uses `chrome.runtime.sendMessage(EXTENSION_ID, …)` from the page. Chrome allows this because:

1. the manifest lists the site in `externally_connectable`;
2. the manifest pins the extension ID with a public `key`;
3. the background script checks the sender origin again.

If the extension is missing, the site still creates and downloads the sticker and shows install instructions.

## The extension (`apps/extension`)

| Script | World | Responsibility |
| --- | --- | --- |
| `sidepanel.html` + `panel/main.tsx` | extension page | The full studio, theme, panel adapter. |
| `background.js` | service worker | Side-panel behavior, external website messages, find/activate the WhatsApp tab. |
| `content.js` | isolated, only `web.whatsapp.com` | Validate extension messages, base64 ↔ ArrayBuffer, relay to/from the page, resolve request IDs. |
| `page.js` | MAIN, only `web.whatsapp.com` | Read WhatsApp’s module loader, upload the audio, send the sticker, open the forward sheet. |

### A send, step by step

```
panel  ── tabs.sendMessage({type:'sonic:send', webp, audio, …}) ──►  content
content ── window.postMessage({…, webp: ArrayBuffer}, origin, transfer) ──► page
page   ── WAWebUploadManager.encryptAndUpload(audio) ──► WhatsApp
page   ── WAWebMediaPrep('sticker').sendToChat({stickerAudio}) ──► WhatsApp
page   ── postMessage({kind:'sent'}) ──► content ── sendResponse ──► panel
```

The website path is the same after the background finds the tab:

```
web page ── runtime.sendMessage(EXT_ID, {type:'sonic:send'}) ──► background
background ── tabs.sendMessage(…, {type:'sonic:send'}) ──► content ──► page
```

Only one send runs at a time per WhatsApp tab (`busy` in `page/main.ts`).

### Chats

- **Open chat:** `WAWebChatCollection.ChatCollection.getActive()`.
- **Yourself:** `WAWebUserPrefsMeUser` getters, then `WAWebFindChatAction.findOrCreateLatestChat` if needed.
- **Forward:** after the send, wait for an ack, then open `WAWebForwardMessageFlowLoadable` with the message model.

### The module bridge

WhatsApp exposes `window.require`, `window.importNamespace` and `window.requireLazy`. The page script resolves modules by name and reports missing ones. `missingModules()` is the canary: when WhatsApp renames something, the panel says the extension needs an update instead of failing silently.

Sound-sticker gating is enabled locally by patching `WAWebABProps.getABPropConfigValue` and `WAWebSoundStickerGating`. This affects only the page session.

### Extension identity

The manifest contains an RSA **public** key. Chrome derives the extension ID from its SHA-256:

`hfphpgljahkhnfbplpaegpggnmdpphlg`

Changing that key changes the ID. If you do, update:

- `apps/web/src/lib/adapter.ts` (`EXTENSION_ID`)
- `apps/extension/manifest.json` (`externally_connectable` only lists origins, not the ID)
- `scripts/check-extension.mjs`
- the installer copy in the README

## The shared library

IndexedDB is origin-scoped, so the page at `bilalmesk.github.io` and the extension at `chrome-extension://…` cannot open the same database directly. The extension owns the database and the website uses a transport:

```
web studio (LibraryPanel/useStudio)
  └─ LibraryTransport in apps/web/src/lib/shared-library.ts
       └─ chrome.runtime.sendMessage(EXTENSION_ID, {type:'sonic:library:…'})
            └─ extension background service worker
                 └─ IndexedDB 'sonicsticker' / 'stickers'
                      ▲
extension side panel ─────┘ (idb-keyval, same origin and store)
```

- `packages/studio/src/lib/library.ts` has a local implementation and a configurable `LibraryTransport`. The extension panel uses local; the web app installs the extension transport at boot.
- The list is split into metadata (`sonic:library:list`) and one message per sticker (`sonic:library:get`), so a large library never becomes one enormous message.
- Saves, favourites, removals, clear and usage have their own messages.
- The web transport requires extension **0.3.0+**. Older extensions simply fall back to the website's local library instead of timing out on unknown messages.
- On first run with a supporting extension, `migrateLocalToExtension()` copies any existing website-only stickers; the migration flag is only set after every save is acknowledged, so a partial failure retries next load.
- The extension panel and background share IndexedDB because they share the extension origin; no relay through the page is needed for the panel.

Security: library messages are gated by the same origin allowlist and sender check as the send bridge. They expose sticker data to the allowed site, which is the point of the feature; no other origin can call them.

## The phone companion bot

A phone browser cannot install the extension, and no web page can inject a sticker into WhatsApp. The live studio therefore supports an optional **self-hosted companion bot** for phones (and any browser without the extension).

```
live studio ── HTTPS + bearer token ──► bot HTTP API (Node)
                                         └─ Baileys linked device
                                              ├─ upload audio (Ogg/Opus)
                                              ├─ upload sticker (WebP)
                                              └─ StickerMessage + AudioMessage (field 26)
```

- `bot/` is a standalone CommonJS Node service (not part of npm workspaces and not deployed by Pages). It uses `@whiskeysockets/baileys`, QR or pairing-code linking, a persistent session folder and a small `http` server.
- `bot/src/server.js` has no Baileys dependency, so its auth, CORS, validation and queueing are tested by `bot/test/server.test.js`. `bot/src/send.js` is the field-26 upload/send path adapted from the MIT sound-sticker bot; it is only exercised against a linked account.
- The website's phone bridge (`apps/web/src/lib/phone-bot.ts`) normalizes the bot URL/token, calls `/health`, and posts base64 WebP/Opus to `/api/send`. It requires HTTPS except on localhost and stores the config in `localStorage`.
- The phone panel is part of `SendDialog`. It appears only when the extension is unavailable, so desktop extension users are unaffected.
- `npm run check:phone` runs the built site against a mock bot API and verifies that the phone setup/test/send flow posts a valid sticker pair.
- The bot is single-tenant and single-account. It is explicitly not a hosted multi-user service; the README warns about token exposure and account bans.

### Why not reuse the Android “Add to WhatsApp” intent?

The old Android sticker apps use the official `com.whatsapp.intent.action.ENABLE_STICKER_PACK` content-provider flow. That imports a **silent WebP sticker pack**; its `contents.json` has no audio field. It cannot send a sound sticker (or send a single sticker into a chat). The linked-device message path is the only open-source option that actually carries audio.

## Build and release

- **Web:** Vite + React + Tailwind 4. `BASE_PATH` controls the Pages subpath.
- **Extension:** Vite builds the side panel; esbuild bundles background/content/page as IIFEs; the build script copies the manifest and icons into `apps/extension/dist`.
- **Icons and OG image:** `node scripts/make-icons.mjs` (sharp).
- **Release:** `.github/workflows/release.yml` builds, zips `dist/` and publishes the zip plus `SHA256SUMS.txt` on a `v*` tag.
- **Pages:** `.github/workflows/deploy.yml` builds with `BASE_PATH=/sonicsticker/` and deploys the static site.

## Security boundaries

- Website ↔ extension: pinned ID, origin allowlist in the manifest, origin check in the background, narrow message schema.
- Extension ↔ page: `window.postMessage` with `location.origin`, validated tag and direction. The page only accepts messages from the same window.
- No remote code, no `eval`, no remote fonts or analytics.
- Blobs are transferred between worlds, not stored in extension storage.

## Failure modes

| Symptom | Likely cause | Where |
| --- | --- | --- |
| “Extension off” in the web studio | Not installed / different profile | web adapter ping |
| “No WhatsApp tab” | WhatsApp Web not open | background / panel adapter |
| “Reload WhatsApp” | Tab open but content script not injected | content missing |
| “Needs an update” | WhatsApp renamed modules | `missingModules()` |
| Send fails with `no-open-chat` | No chat selected | page bridge |
| Upload failed | Audio rejected | `uploadSound` |
| 500 KB error | Clip too complex | core planner |
