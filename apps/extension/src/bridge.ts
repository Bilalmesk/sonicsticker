export const BRIDGE_TAG = 'sonicsticker-bridge'

export interface PageStatus {
  ready: boolean
  chat?: string | null
  isGroup?: boolean
  missing?: string[]
  reason?: 'not-signed-in' | 'whatsapp-changed' | 'content-missing' | null
  detail?: string
}

export type SendStep = 'finding-chat' | 'uploading-sound' | 'sending' | 'waiting' | 'opening-forward'

export type ToPage =
  | { tag: typeof BRIDGE_TAG; to: 'page'; kind: 'status'; id: string }
  | {
      tag: typeof BRIDGE_TAG
      to: 'page'
      kind: 'send'
      id: string
      webp: ArrayBuffer
      audio: ArrayBuffer
      seconds: number
      side: number
      destination: 'open-chat' | 'own-chat' | 'own-chat-forward'
    }

export type FromPage =
  | { tag: typeof BRIDGE_TAG; to: 'content'; kind: 'status'; id: string; status: PageStatus }
  | { tag: typeof BRIDGE_TAG; to: 'content'; kind: 'progress'; id: string; step: SendStep }
  | { tag: typeof BRIDGE_TAG; to: 'content'; kind: 'sent'; id: string; forwarding: boolean; chat?: string | null }
  | { tag: typeof BRIDGE_TAG; to: 'content'; kind: 'failed'; id: string; code: string; detail?: string }

export function postToPage(message: ToPage | FromPage, transfer: Transferable[] = []): void {
  window.postMessage(message, location.origin, transfer)
}

export function listenForPage(handler: (message: FromPage) => void): () => void {
  const onMessage = (event: MessageEvent) => {
    if (event.source !== window || event.origin !== location.origin) return
    const data = event.data as FromPage | null
    if (!data || typeof data !== 'object' || data.tag !== BRIDGE_TAG || data.to !== 'content') return
    handler(data)
  }
  window.addEventListener('message', onMessage)
  return () => window.removeEventListener('message', onMessage)
}

export function listenForPageRequests(handler: (message: ToPage) => void): () => void {
  const onMessage = (event: MessageEvent) => {
    if (event.source !== window || event.origin !== location.origin) return
    const data = event.data as ToPage | null
    if (!data || typeof data !== 'object' || data.tag !== BRIDGE_TAG || data.to !== 'page') return
    handler(data)
  }
  window.addEventListener('message', onMessage)
  return () => window.removeEventListener('message', onMessage)
}
