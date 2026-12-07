import { listenForPageRequests, postToPage, type FromPage } from '../bridge'
import { WhatsAppError, getStatus, loaderReady, sendSoundSticker } from './whatsapp'

let busy = false

function fail(id: string, code: string, detail?: string): void {
  const message: FromPage = { tag: 'sonicsticker-bridge', to: 'content', kind: 'failed', id, code, detail }
  postToPage(message)
}

listenForPageRequests(async (message) => {
  if (message.kind === 'status') {
    postToPage({ tag: 'sonicsticker-bridge', to: 'content', kind: 'status', id: message.id, status: getStatus() })
    return
  }
  if (message.kind !== 'send') return
  if (busy) {
    fail(message.id, 'send-failed', 'Another sticker is already being sent.')
    return
  }
  if (!loaderReady()) {
    fail(message.id, 'not-ready', 'WhatsApp Web is still loading.')
    return
  }
  busy = true
  try {
    const result = await sendSoundSticker({
      webp: new Blob([message.webp], { type: 'image/webp' }),
      audio: new Blob([message.audio], { type: 'audio/ogg; codecs=opus' }),
      seconds: message.seconds,
      side: message.side,
      destination: message.destination,
      onStep: (step) => postToPage({ tag: 'sonicsticker-bridge', to: 'content', kind: 'progress', id: message.id, step }),
    })
    postToPage({
      tag: 'sonicsticker-bridge',
      to: 'content',
      kind: 'sent',
      id: message.id,
      forwarding: result.forwarding,
      chat: result.chat,
    })
  } catch (error) {
    const code = error instanceof WhatsAppError ? error.code : 'send-failed'
    const detail = String((error as Error)?.message ?? error)
    console.warn('[SonicSticker] sending failed:', code, detail, error)
    fail(message.id, code, detail)
  } finally {
    busy = false
  }
})
