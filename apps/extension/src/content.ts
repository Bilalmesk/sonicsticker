import { BRIDGE_TAG, type FromPage, type ToPage } from './bridge'

interface Pending {
  resolve: (value: unknown) => void
  timer: number
  kind: 'status' | 'send'
}

const pending = new Map<string, Pending>()

function id(): string {
  return crypto.randomUUID()
}

function decode(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

function settle(requestId: string, value: unknown): void {
  const entry = pending.get(requestId)
  if (!entry) return
  pending.delete(requestId)
  window.clearTimeout(entry.timer)
  entry.resolve(value)
}

window.addEventListener('message', (event) => {
  if (event.source !== window || event.origin !== location.origin) return
  const data = event.data as FromPage | null
  if (!data || typeof data !== 'object' || data.tag !== BRIDGE_TAG || data.to !== 'content') return
  if (data.kind === 'progress') {
    chrome.runtime.sendMessage({ type: 'sonic:progress', requestId: data.id, step: data.step }).catch(() => undefined)
    return
  }
  if (data.kind === 'status') {
    settle(data.id, data.status)
    return
  }
  if (data.kind === 'sent') {
    settle(data.id, { ok: true, forwarding: data.forwarding, chat: data.chat ?? null })
    return
  }
  if (data.kind === 'failed') {
    settle(data.id, { ok: false, code: data.code, detail: data.detail })
  }
})

function requestStatus(): Promise<unknown> {
  return new Promise((resolve) => {
    const requestId = id()
    const timer = window.setTimeout(() => {
      pending.delete(requestId)
      resolve({ ready: false, reason: 'content-missing' })
    }, 6000)
    pending.set(requestId, { resolve, timer, kind: 'status' })
    const message: ToPage = { tag: BRIDGE_TAG, to: 'page', kind: 'status', id: requestId }
    window.postMessage(message, location.origin)
  })
}

function requestSend(message: {
  webp: string
  audio: string
  seconds: number
  side: number
  destination: 'open-chat' | 'own-chat' | 'own-chat-forward'
}): Promise<unknown> {
  return new Promise((resolve) => {
    const requestId = id()
    const timer = window.setTimeout(() => {
      pending.delete(requestId)
      resolve({ ok: false, code: 'timeout', detail: 'The WhatsApp page did not answer in time.' })
    }, 125_000)
    pending.set(requestId, { resolve, timer, kind: 'send' })
    const webp = decode(message.webp)
    const audio = decode(message.audio)
    const toPage: ToPage = {
      tag: BRIDGE_TAG,
      to: 'page',
      kind: 'send',
      id: requestId,
      webp,
      audio,
      seconds: message.seconds,
      side: message.side,
      destination: message.destination,
    }
    window.postMessage(toPage, location.origin, [webp, audio])
  })
}

chrome.runtime.onMessage.addListener((message: { type?: string } & Record<string, unknown>, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return
  if (message?.type === 'sonic:status') {
    requestStatus().then(sendResponse)
    return true
  }
  if (message?.type === 'sonic:send') {
    if (
      typeof message.webp !== 'string' ||
      typeof message.audio !== 'string' ||
      typeof message.seconds !== 'number' ||
      typeof message.side !== 'number' ||
      (message.destination !== 'open-chat' && message.destination !== 'own-chat' && message.destination !== 'own-chat-forward')
    ) {
      sendResponse({ ok: false, code: 'send-failed', detail: 'Invalid sticker payload.' })
      return
    }
    requestSend({
      webp: message.webp,
      audio: message.audio,
      seconds: message.seconds,
      side: message.side,
      destination: message.destination,
    }).then(sendResponse)
    return true
  }
})
