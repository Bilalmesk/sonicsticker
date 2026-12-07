import type { ChatStatus, Destination, SendResult, SendableSticker, WhatsAppAdapter } from '@sonicsticker/studio'

export const EXTENSION_ID = 'hfphpgljahkhnfbplpaegpggnmdpphlg'

type RuntimeMessage = Record<string, unknown>

function runtime(): typeof chrome.runtime | undefined {
  const api = (window as unknown as { chrome?: typeof chrome }).chrome
  return api?.runtime?.sendMessage ? api.runtime : undefined
}

function sendToExtension<T>(message: RuntimeMessage, timeoutMs = 180_000): Promise<T | null> {
  return new Promise((resolve) => {
    const api = runtime()
    if (!api) {
      resolve(null)
      return
    }
    let settled = false
    const timer = window.setTimeout(() => {
      if (settled) return
      settled = true
      resolve(null)
    }, timeoutMs)
    const finish = (value: T | null) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      resolve(value)
    }
    try {
      // The website can reach the extension because the manifest lists this origin in
      // externally_connectable, and the public key in the manifest pins the extension ID.
      api.sendMessage(EXTENSION_ID, message, (response: T) => {
        if (api.lastError) finish(null)
        else finish(response ?? null)
      })
    } catch {
      finish(null)
    }
  })
}

let pinged: { at: number; ok: boolean } | null = null

export async function extensionAvailable(force = false): Promise<boolean> {
  if (!force && pinged && Date.now() - pinged.at < 20_000) return pinged.ok
  const response = await sendToExtension<{ ok?: boolean }>({ type: 'sonic:ping' }, 2500)
  const ok = response?.ok === true
  pinged = { at: Date.now(), ok }
  return ok
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(binary)
}

async function blobToBase64(blob: Blob): Promise<string> {
  return toBase64(new Uint8Array(await blob.arrayBuffer()))
}

export function createWebAdapter(): WhatsAppAdapter {
  return {
    kind: 'web',
    available: () => extensionAvailable(true),
    async status(): Promise<ChatStatus> {
      if (!(await extensionAvailable())) return { ready: false, reason: 'extension-missing' }
      const response = await sendToExtension<ChatStatus>({ type: 'sonic:status' }, 8000)
      return response ?? { ready: false, reason: 'content-missing' }
    },
    async send(sticker: SendableSticker, destination: Destination): Promise<SendResult> {
      if (!(await extensionAvailable())) {
        return { ok: false, code: 'extension-missing' }
      }
      const [webp, audio] = await Promise.all([blobToBase64(sticker.webp), blobToBase64(sticker.audio)])
      const response = await sendToExtension<SendResult>({
        type: 'sonic:send',
        webp,
        audio,
        seconds: sticker.seconds,
        side: sticker.side,
        destination,
      })
      return response ?? { ok: false, code: 'extension-missing', detail: 'The extension did not answer.' }
    },
    openWhatsApp() {
      window.open('https://web.whatsapp.com/', '_blank', 'noopener,noreferrer')
    },
  }
}
