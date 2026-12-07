# QA

## Automated

| Command | What it covers |
| --- | --- |
| `npm test` | 70 unit tests: Ogg CRC/pages, WebP chunk assembly, sticker EXIF metadata, size planning, crop geometry, trim maths, formatting, send errors, phone-bot config, extension version gate. |
| `npm run test:bot` | 4 companion bot API tests: token auth, CORS, health, payload validation, unlinked state. The actual WhatsApp send requires linking and is not unit-tested. |
| `npm run typecheck` | Strict TypeScript across website, extension, studio and engine. |
| `npm run build` | Production website and unpacked extension. |
| `npm run e2e` | Real Chrome: video → WebP + Opus, result render, send dialog, library persistence; still image + synthesized preset; theme toggle. |
| `npm run check:extension` | Loads the unpacked extension into Chromium, opens the side panel, fails on console errors. |
| `npm run check:bridge` | Serves the site, loads the extension, and asserts the website → extension handshake is allowed. |
| `npm run check:sync` | Creates a sticker on the built website, finds it in the extension library, creates a second one in the side panel, and finds both on the website. Requires a built site and extension. |
| `npm run check:migration` | Creates a sticker with no extension, relaunches the same profile with the extension, and verifies the sticker migrates into both libraries once. |
| `npm run check:phone` | Starts a mock companion bot, opens the phone Send panel, tests the bot, sends a sticker, and verifies the bot receives the WebP + Opus pair. |

Unit tests do not need a browser or FFmpeg. `npm run e2e` needs FFmpeg for the fixtures and a Chrome/Chromium that supports WebCodecs.

## Manual matrix

### Creation

- [ ] Video with audio: own sound is selected automatically, trims sync.
- [ ] Landscape video: drag left/right, zoom to 2×, create; the result contains only the chosen square, not the full frame.
- [ ] Portrait video: drag up/down; crop stays inside the frame.
- [ ] Square video: zoom in, drag; crop controls move the framing.
- [ ] Still photo and GIF: crop/zoom before creating.
- [ ] Frame → Whole: the entire picture is shown with transparent sides.
- [ ] Reset crop returns to 1× centre.
- [ ] Cropping after a result clears the result, so a stale sticker cannot be sent.
- [ ] Video without audio: “Clip audio” disabled, external sound required.
- [ ] Moving the clip trim updates the sticker duration and the sound range.
- [ ] External sound longer than the clip: loop and freeze both change the output.
- [ ] GIF / animated WebP / APNG: animation is captured; no crash on repeated frames.
- [ ] Still PNG/JPG/WebP: sticker fills the sound length.
- [ ] Transparent PNG with “Fit”: transparency preserved.
- [ ] Upload MP3, WAV, M4A, OGG, and a video file as a sound source.
- [ ] Record a voice note; recording stops at 30 s; cancel/stop leaves a usable blob.
- [ ] All 12 presets render and preview; “Show all” toggles.
- [ ] Pack name/author/emoji appear in the downloaded file’s metadata.
- [ ] 10 s and 30 s clips both fit or fail with a useful message.
- [ ] A very busy 30 s clip falls back to lower fps/resolution instead of breaking.
- [ ] Cancel during encoding returns to the editor without a stuck state.

### Sending (extension)

- [ ] Side panel opens from the toolbar on `web.whatsapp.com`.
- [ ] Status shows the open chat name and updates on focus.
- [ ] No WhatsApp tab: clear “no tab” state; “Open WhatsApp Web” works.
- [ ] Signed out: not-signed-in message, send disabled.
- [ ] Tab open but content script missing: reload prompt works.
- [ ] Send to open chat, to yourself, and to yourself + forward.
- [ ] Sent sticker plays on a phone with a recent WhatsApp.
- [ ] Old WhatsApp: sticker arrives, animates, no audio.
- [ ] WhatsApp module rename: “Needs an update”, no silent failure.
- [ ] Two sends at once are serialized, not interleaved.
- [ ] Sending from the website while no extension is installed shows install instructions.
- [ ] Website → extension send queues nothing and returns the real result when installed.

### Library

- [ ] Autosave on: new result appears immediately.
- [ ] Autosave off: “Save it now” works.
- [ ] Favourite filter; search; delete; clear all.
- [ ] Re-send from library to the current destination.
- [ ] Download zip contains `.webp`, `.ogg`, `project.json`, `READ-ME.txt`.
- [ ] Storage blocked/full: user gets a non-fatal notice and can still download.
- [ ] Sticker created on the live website appears in the extension side-panel library.
- [ ] Sticker created in the extension appears on the website after opening/refreshing the library.
- [ ] Favourite/delete/clear from one side is reflected on the other after refresh.
- [ ] No extension: website library remains local and usable.
- [ ] Extension 0.2: website falls back to local without long hangs.
- [ ] Install 0.3 after using a local web library, reload: local stickers migrate once, no duplicates on a second reload.
- [ ] A large library opens without one giant runtime message; loading is per-sticker.

### Phone companion bot

- [ ] `npm run test:bot` passes.
- [ ] Bot starts, prints token and QR; pairing code works when `PAIRING_NUMBER` is set.
- [ ] `/health` reports connected after linking; 401 without the token.
- [ ] CORS allows the live site and localhost only.
- [ ] Phone Send panel: setup form saves, **Save & test** reports connected, **Send from this phone** posts the pair.
- [ ] Send to own chat; sticker arrives and plays audio.
- [ ] Send to a phone number; sticker arrives in that chat.
- [ ] Invalid token / unreachable bot / not-linked bot all show a readable error.
- [ ] HTTPS is required from the live site; localhost HTTP works only in local testing.
- [ ] Bot restarts reconnect; session volume persists across container restart.
- [ ] Removing/rotating the token invalidates the old one.
- [ ] Unlinking the phone device makes the bot report not-linked.

### Interface

- [ ] Light and dark themes on landing, studio, result, library, panel.
- [ ] Tab order and visible focus in every control.
- [ ] Trim handles with arrows/Home/End.
- [ ] Send dialog: focus trap, Escape closes, backdrop closes, form controls labelled.
- [ ] 320 px, 390 px, 768 px, 1024 px, 1440 px widths.
- [ ] Side panel widths 350 px / 430 px / 560 px.
- [ ] Reduced motion: no marquee/floating/equalizer animation.
- [ ] Screen reader announces errors, notices, sending state and result.
- [ ] Long chat names truncate; long pack names don’t break layout.
- [ ] OS emoji rendering differences do not hide controls.

### Browser support

- [ ] Chrome 116+ (primary)
- [ ] Edge 116+
- [ ] Brave current
- [ ] Chromium current
- [ ] Firefox: the studio should say WebCodecs is missing; the extension is not installable.
- [ ] Safari: the studio may work on recent versions; sending is not supported. Not a release target.

## Release checklist

- [ ] `npm run check` passes.
- [ ] `npm run e2e` passes.
- [ ] `npm run check:extension` passes.
- [ ] `npm run package:extension` produces the zip and it loads unpacked from a clean profile.
- [ ] The Pages build works under `/sonicsticker/` and the extension ID matches the web adapter.
- [ ] Screenshots regenerated if the UI changed.
- [ ] Version bumped in root, extension manifest, changelog.
- [ ] Tag `vX.Y.Z`; the release workflow attaches the zip and checksum.
