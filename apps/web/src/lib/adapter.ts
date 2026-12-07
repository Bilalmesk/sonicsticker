import type { ChatStatus, Destination, SendResult, SendableSticker, WhatsAppAdapter } from '@sonicsticker/studio'

export const EXTENSION_ID = 'hfphpgljahkhnfbplpaegpggnmdpphlg'

type RuntimeMessage = Record<string, unknown>

function runtime(): typeof chrome.runtime | undefined {
  const api = (window as unknown as { chrome?: typeof chrome }).chrome
  return api?.runtime?.sendMessage ? api.runtime : undefined
}

export function sendToExtension<T>(message: RuntimeMessage, timeoutMs = 180_000): Promise<T | null> {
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

let pinged: { at: number; ok: boolean; version?: string } | null = null

async function pingExtension(force = false): Promise<{ ok: boolean; version?: string }> {
  if (!force && pinged && Date.now() - pinged.at < 20_000) return pinged
  const response = await sendToExtension<{ ok?: boolean; version?: string }>({ type: 'sonic:ping' }, 2500)
  const info = { at: Date.now(), ok: response?.ok === true, version: response?.version }
  pinged = info
  return info
}

export async function extensionAvailable(force = false): Promise<boolean> {
  return (await pingExtension(force)).ok
}

export function versionAtLeast(version: string | undefined, minimum: string): boolean {
  if (!version) return false
  const left = version.split('.').map((part) => Number.parseInt(part, 10) || 0)
  const right = minimum.split('.').map((part) => Number.parseInt(part, 10) || 0)
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const a = left[i] ?? 0
    const b = right[i] ?? 0
    if (a > b) return true
    if (a < b) return false
  }
  return true
}

/** Library messages only exist in 0.3.0 and later. */
export async function extensionSupportsLibrary(force = false): Promise<boolean> {
  const info = await pingExtension(force)
  return info.ok && versionAtLeast(info.version, '0.3.0')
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

