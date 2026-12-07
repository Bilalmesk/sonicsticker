# SonicSticker companion bot

A small **self-hosted** service that lets the live studio send the **actual sound sticker** from a phone.

A phone browser cannot insert a sound sticker into WhatsApp: Chrome Android has no extensions, WhatsApp has no public sticker API, and the Web Share sheet can only attach files. The old Android sticker apps use the official `ENABLE_STICKER_PACK` intent, which adds a **silent sticker pack** — its format has no audio field.

This bot uses the only open-source method that sends a real sound sticker: it links to WhatsApp as a **device** (like WhatsApp Web) and sends a sticker message with an Ogg/Opus `AudioMessage` inside protobuf field 26. The protocol code is adapted from the MIT [whatsapp-sound-sticker-bot](https://github.com/DavidRamirez206/whatsapp-sound-sticker-bot) and the research from [wa-sound-sticker](https://github.com/alkhrzmy/wa-sound-sticker).

> **Read this first.** This is an unofficial WhatsApp client. Linking an account carries a risk of restrictions or a ban, and WhatsApp can change the protocol at any time. Use a secondary number you can afford to lose. Do not expose the bot or its token publicly.

## What you need

- A machine that stays awake: a small VPS, a spare PC, a Raspberry Pi, or a Docker host.
- Node.js 22.12+ (or Docker).
- A phone with WhatsApp to scan the pairing QR. The bot works on any phone browser once it is running; no extension needed.
- **HTTPS** for the bot if the live studio is served over HTTPS. `http://localhost` works only for local testing. A Cloudflare Tunnel or a reverse proxy with TLS is the easy path.

## Run it

```bash
cd bot
npm install
BOT_TOKEN="$(openssl rand -hex 24)" npm start
```

On Windows PowerShell:

```powershell
cd bot
npm install
$env:BOT_TOKEN = -join ((1..24) | ForEach-Object { '{0:x2}' -f (Get-Random -Maximum 256) })
npm start
```

The terminal prints:

- the API URL (`http://0.0.0.0:8787`);
- a bot token;
- a QR code.

On the phone: **WhatsApp → Settings → Linked devices → Link a device**, scan the QR.

If you cannot scan a QR, set `PAIRING_NUMBER` (country code + number, digits only) and use the printed pairing code.

Then make the port reachable over HTTPS. With Cloudflare Tunnel:

```bash
cloudflared tunnel --url http://localhost:8787
```

Copy the `https://…trycloudflare.com` URL. In the live studio:

1. Create a sticker.
2. Press **Send to WhatsApp**.
3. In **Send from this phone**, enter the bot URL and token.
4. Optionally enter a phone number (country code, digits) to send there. Leave it blank to send to **your own chat**.
5. **Save & test**, then **Send from this phone**.

The sticker arrives in WhatsApp as a real sound sticker. If you send it to your own chat, open WhatsApp and forward it.

## Docker

```bash
cd bot
cp .env.example .env
# edit BOT_TOKEN and PAIRING_NUMBER if you want
docker compose up -d --build
docker compose logs -f
```

The session is stored in the `bot-data` volume. **Treat that volume like a password**: it contains the linked-device keys. Back it up privately; never commit it.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `BOT_PORT` | `8787` | HTTP port. |
| `BOT_HOST` | `0.0.0.0` | Bind address. |
| `BOT_TOKEN` | generated | Bearer token for the API. Print it; put it in the live studio. |
| `BOT_SESSION_DIR` | `./session` | WhatsApp linked-device session. Persistent. |
| `PAIRING_NUMBER` | empty | Optional phone number for a pairing code instead of a QR. Digits only, with country code. |
| `BOT_ALLOWED_ORIGINS` | the live site + localhost dev | Comma-separated CORS origins. |

## API

All endpoints except `/` require `Authorization: Bearer <BOT_TOKEN>`.

- `GET /health` → `{ ok, connected, me }`
- `POST /api/send` with JSON:
  ```json
  {
    "webp": "base64…",
    "audio": "base64…",
    "seconds": 2.2,
    "side": 512,
    "to": "2126…"
  }
  ```
  - `to` is optional. Omit it for your own chat. A phone number with country code or a JID (`…@s.whatsapp.net`, `…@g.us`) is accepted.
  - Returns `{ ok, id, chat }` or `{ ok:false, code, detail }`.
- `GET /` → a status page; no secrets.

## Security

- The token is the only authentication. Anyone with the URL and token can send from the linked account. Keep it out of screenshots, logs and repositories.
- Use HTTPS. A public HTTP bot is a public WhatsApp account.
- The bot is single-account and single-tenant. Do not run it as a shared service for strangers.
- It stores WhatsApp session credentials on disk. Protect the host and back up the session only to a trusted place.
- It logs no sticker media. The session folder and token are not committed.
- Unofficial clients can get a number banned. Use a secondary number.

## How it fits together

```
live studio (phone) ── HTTPS JSON ──► bot API ── Baileys linked device ──► WhatsApp
                                       │
                                       ├─ upload Ogg/Opus as audio
                                       ├─ upload WebP as animated sticker
                                       └─ StickerMessage + AudioMessage (field 26)
```

The code lives in `bot/` and is not deployed by GitHub Pages. Nothing runs on a SonicSticker server; this service is yours.
