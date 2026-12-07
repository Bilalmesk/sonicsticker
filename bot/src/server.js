'use strict';

const http = require('node:http');

/**
 * The bot's HTTP API. Kept free of Baileys so it can be tested with a fake sender.
 *
 * @param {{
 *   token: string,
 *   allowedOrigins: string[],
 *   getStatus: () => Promise<{ connected: boolean, me?: string | null, qr?: string | null }>,
 *   send: (payload: { webp: Buffer, audio: Buffer, seconds: number, side: number, to?: string }) => Promise<{ id: string, chat: string }>,
 *   requestPairing?: (phone: string) => Promise<string>,
 *   log?: (level: string, message: string, extra?: unknown) => void,
 * }} options
 */
function createApiServer({ token, allowedOrigins, getStatus, send, requestPairing, log = () => {} }) {
  const allowed = new Set(allowedOrigins.map((origin) => origin.replace(/\/$/, '')));
  let queue = Promise.resolve();

  const cors = (req, res) => {
    const origin = req.headers.origin;
    if (origin && allowed.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Max-Age', '600');
    }
  };

  const json = (res, status, body) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(body));
  };

  const authorized = (req) => {
    const header = req.headers.authorization || '';
    const value = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!value || value.length !== token.length) return false;
    let mismatch = 0;
    for (let i = 0; i < value.length; i++) mismatch |= value.charCodeAt(i) ^ token.charCodeAt(i);
    return mismatch === 0;
  };

  const readBody = (req, limit = 8 * 1024 * 1024) =>
    new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size > limit) {
          reject(Object.assign(new Error('Request too large.'), { status: 413 }));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });

  const server = http.createServer(async (req, res) => {
    cors(req, res);
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method === 'GET' && req.url === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(
        '<!doctype html><meta charset="utf-8"><title>SonicSticker bot</title>' +
          '<body style="font:16px system-ui;max-width:38rem;margin:4rem auto;padding:0 1rem">' +
          '<h1>SonicSticker companion bot</h1><p>Running. Use the bot URL and token in the live studio to send from a phone.</p>' +
          '<p>Pair it by scanning the QR in the bot terminal, or use PAIRING_NUMBER.</p></body>',
      );
      return;
    }

    if (req.url === '/health' || req.url === '/api/health') {
      if (!authorized(req)) {
        json(res, 401, { ok: false, code: 'unauthorized' });
        return;
      }
      try {
        const status = await getStatus();
        json(res, 200, {
          ok: true,
          connected: status.connected,
          me: status.me ?? null,
          qr: status.connected ? null : status.qr ?? null,
        });
      } catch (error) {
        json(res, 500, { ok: false, code: 'status-failed', detail: String(error?.message ?? error) });
      }
      return;
    }

    if (req.method !== 'POST' || (req.url !== '/api/send' && req.url !== '/api/pair')) {
      json(res, 404, { ok: false, code: 'not-found' });
      return;
    }

    if (!authorized(req)) {
      json(res, 401, { ok: false, code: 'unauthorized' });
      return;
    }

    let body;
    try {
      body = JSON.parse((await readBody(req)).toString('utf8'));
    } catch (error) {
      json(res, error.status || 400, { ok: false, code: 'bad-request', detail: 'Expected a JSON body.' });
      return;
    }

    if (req.url === '/api/pair') {
      if (typeof requestPairing !== 'function') {
        json(res, 501, {
          ok: false,
          code: 'pairing-unavailable',
          detail: 'This bot was built without phone pairing. Scan its QR code instead.',
        });
        return;
      }
      const phone = typeof body?.phone === 'string' ? body.phone.replace(/\D/g, '') : '';
      if (phone.length < 7 || phone.length > 15) {
        json(res, 400, {
          ok: false,
          code: 'invalid-phone',
          detail: 'Enter the full phone number, country code first, digits only.',
        });
        return;
      }
      const linkStatus = await getStatus().catch(() => ({ connected: false }));
      if (linkStatus.connected) {
        json(res, 409, { ok: false, code: 'already-linked', detail: 'This bot is already linked to WhatsApp.' });
        return;
      }
      try {
        const code = await requestPairing(phone);
        if (!code || typeof code !== 'string') throw new Error('WhatsApp did not return a pairing code.');
        log('info', 'pairing code issued');
        json(res, 200, { ok: true, code });
      } catch (error) {
        log('error', 'pairing failed', { message: String(error?.message ?? error) });
        json(res, 500, {
          ok: false,
          code: 'pairing-failed',
          detail: String(error?.message ?? error) || 'Could not create a pairing code. Try again in a moment.',
        });
      }
      return;
    }

    if (
      !body ||
      typeof body.webp !== 'string' ||
      typeof body.audio !== 'string' ||
      typeof body.seconds !== 'number' ||
      typeof body.side !== 'number' ||
      body.seconds <= 0 ||
      body.seconds > 30 ||
      body.side < 64 ||
      body.side > 512 ||
      (body.to !== undefined && typeof body.to !== 'string')
    ) {
      json(res, 400, { ok: false, code: 'invalid-sticker', detail: 'Expected webp, audio, seconds, side and an optional to.' });
      return;
    }

    let webp;
    let audio;
    try {
      webp = Buffer.from(body.webp, 'base64');
      audio = Buffer.from(body.audio, 'base64');
    } catch {
      json(res, 400, { ok: false, code: 'invalid-sticker', detail: 'The media is not valid base64.' });
      return;
    }
    if (webp.length < 100 || audio.length < 100 || webp.length > 2_000_000 || audio.length > 2_000_000) {
      json(res, 400, { ok: false, code: 'invalid-sticker', detail: 'The media is empty or too large.' });
      return;
    }

    const status = await getStatus().catch(() => ({ connected: false }));
    if (!status.connected) {
      json(res, 503, { ok: false, code: 'not-linked', detail: 'The bot is not linked. Scan its QR code or use its pairing code.' });
      return;
    }

    const task = queue.then(() =>
      send({ webp, audio, seconds: body.seconds, side: Math.round(body.side), to: body.to?.trim() || undefined }),
    );
    queue = task.catch(() => undefined);
    try {
      const result = await task;
      log('info', 'sticker sent', { id: result.id });
      json(res, 200, { ok: true, id: result.id, chat: result.chat });
    } catch (error) {
      log('error', 'send failed', { message: String(error?.message ?? error) });
      json(res, 500, { ok: false, code: 'send-failed', detail: String(error?.message ?? error) });
    }
  });

  return { server, listen: (port, host = '0.0.0.0') => new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  }) };
}

module.exports = { createApiServer };
