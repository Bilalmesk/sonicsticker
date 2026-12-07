'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createApiServer } = require('../src/server');

const TOKEN = 'test-token-1234567890';
const ORIGIN = 'http://localhost:5173';

async function withServer(overrides, run) {
  let received = null;
  const api = createApiServer({
    token: TOKEN,
    allowedOrigins: [ORIGIN],
    getStatus: async () => ({ connected: true }),
    send: async (payload) => {
      received = payload;
      return { id: 'msg-1', chat: 'your WhatsApp' };
    },
    ...overrides,
  });
  await api.listen(0, '127.0.0.1');
  const { port } = api.server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    await run(base, () => received);
  } finally {
    await new Promise((resolve) => api.server.close(resolve));
  }
}

const headers = {
  authorization: `Bearer ${TOKEN}`,
  origin: ORIGIN,
  'content-type': 'application/json',
};

test('rejects missing or wrong tokens', async () => {
  await withServer({}, async (base) => {
    const response = await fetch(`${base}/api/send`, {
      method: 'POST',
      headers: { origin: ORIGIN, 'content-type': 'application/json' },
      body: '{}',
    });
    assert.equal(response.status, 401);
  });
});

test('answers CORS preflight for the allowed origin', async () => {
  await withServer({}, async (base) => {
    const response = await fetch(`${base}/api/send`, {
      method: 'OPTIONS',
      headers: { origin: ORIGIN, 'access-control-request-method': 'POST' },
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), ORIGIN);
  });
});

test('reports health and sends a pair to the injected sender', async () => {
  await withServer({}, async (base, received) => {
    const health = await fetch(`${base}/health`, { headers });
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { ok: true, connected: true, me: null });

    const fakeAudio = Buffer.alloc(500, 1).toString('base64');
    const fakeWebp = Buffer.alloc(1200, 2).toString('base64');
    const response = await fetch(`${base}/api/send`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ webp: fakeWebp, audio: fakeAudio, seconds: 2, side: 512, to: '' }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.id, 'msg-1');
    const payload = received();
    assert.equal(payload.seconds, 2);
    assert.equal(payload.side, 512);
    assert.equal(payload.webp.length, 1200);
    assert.equal(payload.audio.length, 500);
  });
});

test('rejects invalid media and reports an unlinked bot', async () => {
  await withServer({}, async (base) => {
    const invalid = await fetch(`${base}/api/send`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ webp: 'x', audio: 'y', seconds: 2, side: 512 }),
    });
    assert.equal(invalid.status, 400);
  });

  await withServer({ getStatus: async () => ({ connected: false }) }, async (base) => {
    const sorted = await fetch(`${base}/api/send`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        webp: Buffer.alloc(200, 1).toString('base64'),
        audio: Buffer.alloc(200, 2).toString('base64'),
        seconds: 1,
        side: 512,
      }),
    });
    assert.equal(sorted.status, 503);
    assert.equal((await sorted.json()).code, 'not-linked');
  });
});
