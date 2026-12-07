import {
  blobToBase64,
  type PhoneBotBridge,
  type PhoneBotConfig,
  type PhoneBotPair,
  type PhoneBotTest,
  type SendResult,
  type SendableSticker,
} from '@sonicsticker/studio'

const KEY = 'sonicsticker:phone-bot:v1'

function isLocal(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
}

/** Accepts https URLs, plus http only on localhost (mixed content otherwise). */
export function normalizePhoneBotConfig(input: PhoneBotConfig): PhoneBotConfig {
  const raw = input.url.trim()
  if (!raw) throw new Error('Enter the URL of your companion bot.')
  let url = raw
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error('That bot URL is not valid.')
  }
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal(parsed.hostname))) {
    throw new Error('The bot URL must use HTTPS (HTTP is only allowed for localhost).')
  }
  const token = input.token.trim()
  if (!token) throw new Error('Enter the bot token printed by the companion bot.')
  const to = input.to?.trim() || ''
  return {
    url: parsed.toString().replace(/\/$/, ''),
    token,
    ...(to ? { to } : {}),
  }
}

function read(): PhoneBotConfig | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PhoneBotConfig>
    if (!parsed.url || !parsed.token) return null
    return normalizePhoneBotConfig({
      url: String(parsed.url),
      token: String(parsed.token),
      to: typeof parsed.to === 'string' ? parsed.to : undefined,
    })
  } catch {
    return null
  }
}

function save(config: PhoneBotConfig | null): void {
  try {
    if (!config) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify(config))
  } catch {
    // A blocked localStorage only means the settings don't persist.
  }
}

async function request(config: PhoneBotConfig, path: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(`${config.url}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${config.token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    })
  } finally {
    window.clearTimeout(timer)
  }
}

function networkMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === 'AbortError') return 'The companion bot did not answer in time.'
  return 'Could not reach the companion bot. Check the URL, that it is running, and its HTTPS tunnel.'
}

export function createPhoneBotBridge(): PhoneBotBridge {
  return {
    load: read,
    save,

    async test(config): Promise<PhoneBotTest> {
      let normalized: PhoneBotConfig
      try {
        normalized = normalizePhoneBotConfig(config)
      } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : 'Check the bot settings.' }
      }
      try {
        const response = await request(normalized, '/health', { method: 'GET' }, 9000)
        if (!response.ok) return { ok: false, detail: `The bot returned HTTP ${response.status}. Check the token.` }
        const body = (await response.json()) as {
          ok?: boolean
          connected?: boolean
          me?: string | null
          qr?: string | null
        }
        if (!body?.ok) return { ok: false, detail: 'The bot did not accept its token.' }
        return {
          ok: true,
          connected: body.connected === true,
          me: body.me ?? null,
          qr: body.qr ?? null,
        }
      } catch (error) {
        return { ok: false, detail: networkMessage(error) }
      }
    },

    async pair(phone: string, config): Promise<PhoneBotPair> {
      let normalized: PhoneBotConfig
      try {
        normalized = normalizePhoneBotConfig(config)
      } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : 'Check the bot settings.' }
      }
      const digits = phone.replace(/\D/g, '')
      if (digits.length < 7 || digits.length > 15) {
        return { ok: false, detail: 'Enter the full phone number, country code first.' }
      }
      try {
        const response = await request(
          normalized,
          '/api/pair',
          { method: 'POST', body: JSON.stringify({ phone: digits }) },
          100_000,
        )
        const body = (await response.json().catch(() => null)) as
          | { ok?: boolean; code?: string; detail?: string }
          | null
        if (!response.ok || !body?.ok || !body.code) {
          return {
            ok: false,
            detail:
              body?.detail ??
              (response.status === 401
                ? 'The bot rejected the token.'
                : 'The bot could not create a pairing code.'),
          }
        }
        return { ok: true, code: String(body.code) }
      } catch (error) {
        return { ok: false, detail: networkMessage(error) }
      }
    },

    async send(sticker: SendableSticker, config): Promise<SendResult> {
      let normalized: PhoneBotConfig
      try {
        normalized = normalizePhoneBotConfig(config)
      } catch (error) {
        return { ok: false, code: 'settings', detail: error instanceof Error ? error.message : 'Check the bot settings.' }
      }
      try {
        const [webp, audio] = await Promise.all([blobToBase64(sticker.webp), blobToBase64(sticker.audio)])
        const response = await request(
          normalized,
          '/api/send',
          {
            method: 'POST',
            body: JSON.stringify({
              webp,
              audio,
              seconds: sticker.seconds,
              side: sticker.side,
              ...(normalized.to ? { to: normalized.to } : {}),
            }),
          },
          130_000,
        )
        const body = (await response.json().catch(() => null)) as
          | { ok?: boolean; id?: string; chat?: string; code?: string; detail?: string }
          | null
        if (!response.ok || !body?.ok) {
          return {
            ok: false,
            code: body?.code ?? `http-${response.status}`,
            detail:
              body?.detail ??
              (response.status === 401
                ? 'The bot rejected the token.'
                : 'The companion bot could not send this sticker.'),
          }
        }
        return { ok: true, chat: body.chat ?? (normalized.to ? normalized.to : 'your WhatsApp') }
      } catch (error) {
        return { ok: false, code: 'network', detail: networkMessage(error) }
      }
    },
  }
}
