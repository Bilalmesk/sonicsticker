'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const baileys = require('@whiskeysockets/baileys');
const { createApiServer } = require('./src/server');
const { sendSoundSticker } = require('./src/send');
const { installStickerAudioPatch } = require('./src/sticker-audio-patch');

const {
  makeWASocket = baileys.default,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  DisconnectReason,
  Browsers,
  proto,
} = baileys;

const PORT = Number(process.env.BOT_PORT || 8787);
const HOST = process.env.BOT_HOST || '0.0.0.0';
const TOKEN = process.env.BOT_TOKEN || crypto.randomBytes(24).toString('hex');
const SESSION_DIR = process.env.BOT_SESSION_DIR || path.join(__dirname, 'session');
const PAIRING_NUMBER = String(process.env.PAIRING_NUMBER || '').replace(/\D/g, '');
const ALLOWED_ORIGINS = (
  process.env.BOT_ALLOWED_ORIGINS ||
  'https://bilalmesk.github.io,http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173'
)
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

const silentLogger = pino({ level: 'silent' });

/** @type {any} */
let sock = null;
let connected = false;
let attempts = 0;
let reconnectTimer = null;
let closing = false;
let socketOpen = false;
let socketWaiters = [];
let lastQr = null;

function markSocketOpen() {
  socketOpen = true;
  const waiters = socketWaiters;
  socketWaiters = [];
  for (const resolve of waiters) resolve();
}

function markSocketClosed() {
  socketOpen = false;
}

/** The QR socket closes after ~60 s. Pairing has to borrow the next open window. */
function waitForSocket(timeoutMs) {
  if (socketOpen) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socketWaiters = socketWaiters.filter((waiter) => waiter !== onOpen);
      reject(new Error('WhatsApp is taking too long to reconnect. Try again in a minute.'));
    }, timeoutMs);
    const onOpen = () => {
      clearTimeout(timer);
      resolve();
    };
    socketWaiters.push(onOpen);
  });
}

function log(level, message, extra) {
  const stamp = new Date().toISOString().slice(11, 19);
  const line = `[${stamp}] ${message}`;
  if (level === 'error') console.error(line, extra ?? '');
  else console.log(line, extra ?? '');
}

function planAfterDisconnect(statusCode) {
  switch (statusCode) {
    case DisconnectReason.loggedOut:
      return { stop: true, reason: 'logged out from the phone. Delete the session folder and link again.' };
    case DisconnectReason.connectionReplaced:
      return { stop: true, reason: 'this session is open somewhere else. Close the other bot instance.' };
    case DisconnectReason.forbidden:
      return { stop: true, reason: 'WhatsApp refused this account (it may be restricted or banned).' };
    case DisconnectReason.multideviceMismatch:
      return { stop: true, reason: 'the linked-device session is no longer valid. Link again.' };
    case DisconnectReason.restartRequired:
      return { stop: false, reason: 'WhatsApp asked for a restart after linking.' };
    default:
      return { stop: false, reason: statusCode ? `connection code ${statusCode}` : 'network error' };
  }
}

function selfJid() {
  if (!sock?.user?.id) throw new Error('WhatsApp has not finished linking.');
  const id = String(sock.user.id);
  if (id.endsWith('@lid')) return id;
  return `${id.split(':')[0]}@s.whatsapp.net`;
}

function targetJid(to) {
  if (!to) return selfJid();
  if (to.includes('@')) return to;
  const digits = to.replace(/\D/g, '');
  if (digits.length < 7) throw new Error('That phone number does not look complete.');
  return `${digits}@s.whatsapp.net`;
}

async function requestPairing(phone) {
  if (connected) throw new Error('This bot is already linked to WhatsApp.');
  await waitForSocket(75_000);
  const socket = sock;
  if (!socket) throw new Error('WhatsApp is still starting. Try again in a moment.');
  return socket.requestPairingCode(String(phone).replace(/\D/g, ''));
}

async function resolveTarget(to) {
  if (!to) return { jid: selfJid(), self: true };
  const jid = targetJid(to);
  if (to.includes('@')) return { jid, self: false };
  try {
    const matches = await sock.onWhatsApp(jid);
    const found = Array.isArray(matches) ? matches.find((match) => match?.exists) : null;
    if (found?.jid) return { jid: found.jid, self: false };
  } catch {
    // Some accounts cannot be looked up; try sending to the number directly.
  }
  return { jid, self: false };
}

async function connect() {
  if (closing) return;
  markSocketClosed();
  try {
    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
    const versionInfo = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
    const socket = makeWASocket({
      version: versionInfo.version,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, silentLogger),
      },
      printQRInTerminal: false,
      browser: Browsers.ubuntu('SonicSticker Bot'),
      logger: silentLogger,
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });
    sock = socket;

    socket.ev.on('creds.update', saveCreds);
    socket.ev.on('connection.update', (update) => {
      if (sock !== socket) return;
      if (update.qr) {
        lastQr = update.qr;
        markSocketOpen();
        if (!PAIRING_NUMBER) {
          console.log('\nScan this QR with WhatsApp → Linked devices → Link a device:\n');
          qrcode.generate(update.qr, { small: true });
        }
      }
      if (update.connection === 'open') {
        connected = true;
        attempts = 0;
        lastQr = null;
        markSocketOpen();
        log('ready', `WhatsApp linked as ${socket.user?.id ?? 'unknown'} · API on port ${PORT}`);
      }
      if (update.connection === 'close') {
        connected = false;
        lastQr = null;
        markSocketClosed();
        const code = update.lastDisconnect?.error?.output?.statusCode;
        const plan = planAfterDisconnect(code);
        if (plan.stop) {
          log('error', plan.reason);
          closing = true;
          if (code === DisconnectReason.loggedOut) {
            // A logged-out session cannot be reused. Drop it and let systemd
            // start a clean socket so a fresh QR can be scanned.
            fs.rm(SESSION_DIR, { recursive: true, force: true })
              .catch(() => {})
              .finally(() => setTimeout(() => process.exit(0), 1500));
          }
          return;
        }
        attempts += 1;
        const delay = Math.min(60_000, 1000 * 2 ** Math.min(attempts, 6)) + Math.floor(Math.random() * 1000);
        if (reconnectTimer) clearTimeout(reconnectTimer);
        log('warn', `${plan.reason}; reconnecting in ${(delay / 1000).toFixed(1)}s`);
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, delay);
      }
    });

    if (PAIRING_NUMBER && !state.creds.registered) {
      setTimeout(async () => {
        try {
          const code = await socket.requestPairingCode(PAIRING_NUMBER);
          log('ready', `Pairing code for ${PAIRING_NUMBER}: ${code}`);
          log('info', 'WhatsApp → Linked devices → Link with phone number instead, then enter the code.');
        } catch (error) {
          log('error', 'Could not create a pairing code; scan the QR above instead.', String(error?.message ?? error));
        }
      }, 3000);
    }
  } catch (error) {
    attempts += 1;
    const delay = Math.min(60_000, 1000 * 2 ** Math.min(attempts, 6));
    log('error', 'Could not start WhatsApp; retrying.', String(error?.message ?? error));
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  }
}

installStickerAudioPatch(proto);

const api = createApiServer({
  token: TOKEN,
  allowedOrigins: ALLOWED_ORIGINS,
  getStatus: async () => ({
    connected,
    me: connected ? sock?.user?.id ?? null : null,
    qr: connected ? null : lastQr,
  }),
  requestPairing,
  send: async ({ webp, audio, seconds, side, to }) => {
    if (!sock || !connected) throw new Error('The bot is not linked to WhatsApp yet.');
    const target = await resolveTarget(to);
    const result = await sendSoundSticker(sock, target.jid, { webp, audio, seconds, side });
    return { id: result.id, chat: target.self ? 'your WhatsApp' : result.chat };
  },
  log,
});

(async () => {
  await fs.mkdir(SESSION_DIR, { recursive: true });
  await api.listen(PORT, HOST);
  log('ready', `HTTP API listening on http://${HOST}:${PORT}`);
  log('info', `Bot token: ${TOKEN}`);
  log('info', 'Keep the token private. Anyone with the URL and token can send from this WhatsApp account.');
  await connect();
})().catch((error) => {
  log('error', 'Fatal startup error', String(error?.stack ?? error));
  process.exit(1);
});

async function shutdown() {
  if (closing) return;
  closing = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  try {
    await sock?.end?.(new Error('SonicSticker bot shutting down'));
  } catch {
    // ignore
  }
  try {
    api.server.close();
  } catch {
    // ignore
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
