# Privacy

SonicSticker is built to keep the awkward part — your photos, clips and voice — on your device.

## The short version

- No SonicSticker account.
- No SonicSticker server.
- No analytics, telemetry, tracking pixels or ads.
- Your files are decoded and encoded in your browser.
- A finished sticker only goes to WhatsApp when you press **Send**.
- Your sticker library lives in your browser’s IndexedDB.

## What is processed, and where

| Data | Where it goes |
| --- | --- |
| The clip, GIF or photo you choose | Read into memory in your browser. Never uploaded to us. |
| The sound you upload or record | Decoded with Web Audio in your browser. Never uploaded to us. |
| The generated WebP and Opus files | Downloaded to your device, or sent to WhatsApp Web when you press Send. |
| Your sticker library | IndexedDB, on this device. Clearing site data or the library deletes it. |
| Pack name, author, theme, destination | `localStorage`, on this device. |
| The microphone recording | Recorded locally with `getUserMedia`; it is not sent anywhere except into the sticker you send. |

## The extension

The Chrome extension asks for:

- `storage` — remember your settings, theme and destination.
- `sidePanel` — show the studio next to WhatsApp Web.
- Host access to `https://web.whatsapp.com/*` — find the open chat and send the sticker. Content scripts only run on that origin.

It does **not** request access to all websites, your history, your downloads or your clipboard.

The website can talk to the extension only from the origins listed in `externally_connectable`: the GitHub Pages site and localhost. The extension accepts a narrow set of messages (`ping`, `status`, `send`) and ignores anything else. Sticker bytes travel in memory from the page to the extension; they are not written to disk by the handoff.

## The shared sticker library

Starting with **0.3.0**, the website and the extension can read and write the same library.

- The library lives in the **extension's** IndexedDB. A web page cannot open another origin's IndexedDB directly, so the web studio sends narrow library messages to the extension background.
- The background only accepts those messages from the origins listed in `externally_connectable` (the GitHub Pages site and localhost), and checks the sender origin again.
- The first time the site runs with a v0.3+ extension, existing website-only stickers are copied into the shared library. The copy is keyed by sticker id, so retrying cannot duplicate them.
- If the extension is missing or older than 0.3.0, the website keeps using its own local IndexedDB. Nothing is lost; the shared library simply isn't available.
- Removing or clearing a sticker from the website updates the extension library and the website's local backup. The reverse is also true when the extension writes.
- The shared library is still on your device. It is **not** uploaded to a SonicSticker server, and it is not part of WhatsApp.

Uninstalling the extension removes the extension's storage, including the shared library. Download any stickers you want to keep first. Website-only stickers created before you enable sharing remain in the website's local store.

## Companion bot (optional)

The phone Send path uses a **self-hosted** companion bot. It is not operated by SonicSticker.

- The live studio sends the finished WebP + Opus pair (and an optional destination phone number) to the bot URL you configure, over HTTPS, with a bearer token.
- The bot links WhatsApp as a **device** (the same mechanism as WhatsApp Web), uploads both media files, and sends the sound sticker.
- The bot stores the linked-device session on its host. Treat that session folder like a password. The live site stores only the bot URL/token in `localStorage` for the browser profile.
- No SonicSticker server receives the media. The bot is your service; its host, logs and backups are your responsibility.
- Anyone with the bot URL and token can send from the linked account. Keep both private. A secondary WhatsApp number is safer.
- Unlinking the device or deleting the session requires linking again. Uninstalling the bot removes its copy of the session, not stickers already sent.

See [bot/README.md](bot/README.md) for setup, security and the API.

## WhatsApp

Sending is done through your signed-in WhatsApp Web session using WhatsApp’s own internal modules. From that point the message is handled by WhatsApp under [WhatsApp’s privacy policy](https://www.whatsapp.com/legal/privacy-policy). SonicSticker never sees the message after it leaves your browser.

The extension locally enables WhatsApp’s sound-sticker feature flags in the page so that the browser can create the sticker. This does not change your account settings or notify anyone.

## Third parties

The site and extension load no remote fonts, scripts or images. Fonts are bundled. Links to GitHub and WhatsApp open in a new tab only when you click them.

## Removing your data

- Delete stickers one by one, or use **Clear all** in the library.
- Clear the site’s data in your browser to remove settings and the web library.
- Uninstall the extension to remove its storage.
- WhatsApp messages you already sent are controlled by WhatsApp and your recipients; deleting the local sticker cannot recall them.

## Contact

Open an issue at https://github.com/Bilalmesk/sonicsticker/issues for privacy questions. Do not paste private media or phone numbers into an issue.
