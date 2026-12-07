# Security

## Reporting a vulnerability

Please open a private security advisory at
**https://github.com/Bilalmesk/sonicsticker/security/advisories/new**.

Do not post exploit details, WhatsApp session data, phone numbers or private media in a public issue. If you cannot use advisories, open a minimal issue asking for a private channel.

## What this project touches

SonicSticker is unusual for a small web app: it decodes user media, runs a browser extension inside a signed-in WhatsApp Web tab, and uses WhatsApp’s internal modules. The threat model follows from that.

- **Media decoding.** Files are decoded by the browser (and WebCodecs), not by a server. A malicious file exploits the browser, not a SonicSticker backend. Keep the browser up to date.
- **WhatsApp internals.** Sending calls WhatsApp Web modules that are not a public API. A WhatsApp update can break sending; a compromised page could theoretically interfere. The bridge validates the message origin and only accepts the narrow protocol in `apps/extension/src/bridge.ts`.
- **Extension permissions.** The extension has host access only to `web.whatsapp.com`, plus `storage` and `sidePanel`. It does not read other tabs, cookies or clipboard data.
- **Website → extension handoff.** The manifest pins the extension ID and `externally_connectable` allows only the GitHub Pages origin and localhost. The background script checks the sender origin again. Stickers are passed as base64 in memory and not persisted by the handoff.
- **Local library.** Stored in IndexedDB. It can contain personal media; treat the browser profile like any other local data and clear it when needed.
- **Unofficial client risks.** Automating a WhatsApp account can lead to restrictions or a ban. Use a secondary account if that matters to you, and do not use the tool for spam.
- **Supply chain.** Dependencies are pinned by `package-lock.json`. The extension bundle is built from this repository; release zips are produced by GitHub Actions. Verify releases against the published checksums.

## What is not in this repository

- No WhatsApp credentials, session files or QR codes.
- No private extension signing key. The `key` in the manifest is a **public** key used only to pin the extension ID.
- No analytics tokens or API secrets.

## Supported versions

Only the latest release and the current `main` branch are supported. The Chrome extension requires Chrome/Edge/Brave 116+.

## A note on account safety

SonicSticker is not affiliated with WhatsApp or Meta. Using it violates no security boundary of yours, but it does use undocumented WhatsApp Web behavior. WhatsApp may change that behavior or restrict accounts that use unofficial tools. That risk is yours to decide on.
