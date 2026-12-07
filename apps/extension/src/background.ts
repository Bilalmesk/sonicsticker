import {
  clearLibraryRecords,
  deleteLibraryRecord,
  deserializeRecord,
  favoriteLibraryRecord,
  getLibraryRecord,
  libraryStorageEstimate,
  listLibraryMeta,
  putLibraryRecord,
  serializeRecord,
  type SerializedRecord,
} from './library'

const WHATSAPP = 'https://web.whatsapp.com/*'
const ALLOWED_ORIGINS = ['https://bilalmesk.github.io', 'http://localhost', 'http://127.0.0.1']

type ExternalMessage =
  | { type: 'sonic:ping' }
  | { type: 'sonic:status' }
  | {
      type: 'sonic:send'
      webp: string
      audio: string
      seconds: number
      side: number
      destination: 'open-chat' | 'own-chat' | 'own-chat-forward'
    }
  | { type: 'sonic:library:list' }
  | { type: 'sonic:library:get'; id: string }
  | { type: 'sonic:library:save'; item: SerializedRecord }
  | { type: 'sonic:library:favorite'; id: string; favorite: boolean }
  | { type: 'sonic:library:remove'; id: string }
  | { type: 'sonic:library:clear' }
  | { type: 'sonic:library:usage' }

function isAllowed(sender: chrome.runtime.MessageSender): boolean {
  const url = sender.origin ?? sender.url ?? ''
  try {
    const parsed = new URL(url)
    return ALLOWED_ORIGINS.includes(`${parsed.protocol}//${parsed.hostname}`)
  } catch {
    return false
  }
}

async function findTab(): Promise<chrome.tabs.Tab | undefined> {
  const tabs = await chrome.tabs.query({ url: WHATSAPP })
  return tabs.sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))[0]
}

async function focusTab(tab: chrome.tabs.Tab): Promise<void> {
  if (tab.id === undefined) return
  try {
    await chrome.tabs.update(tab.id, { active: true })
    if (tab.windowId !== undefined) await chrome.windows.update(tab.windowId, { focused: true })
  } catch {
    // focusing is best-effort
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms)
  })
  try {
    return await Promise.race([promise.catch(() => fallback), timeout])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

const NO_CONTENT = { ready: false, reason: 'content-missing', missing: [] }
const SEND_TIMEOUT = { ok: false, code: 'timeout', detail: 'WhatsApp Web did not answer in time.' }
const SEND_NO_CONTENT = {
  ok: false,
  code: 'content-missing',
  detail: 'Reload the WhatsApp Web tab after installing or updating SonicSticker.',
}

async function readStatus(): Promise<unknown> {
  const tab = await findTab()
  if (tab?.id === undefined) return { ready: false, reason: 'no-tab' }
  const result = await withTimeout<unknown>(chrome.tabs.sendMessage(tab.id, { type: 'sonic:status' }), 6500, NO_CONTENT)
  return result ?? NO_CONTENT
}

async function send(message: Extract<ExternalMessage, { type: 'sonic:send' }>): Promise<unknown> {
  const tab = await findTab()
  if (tab?.id === undefined) return { ok: false, code: 'no-tab' }
  await focusTab(tab)
  const result = await withTimeout<unknown>(
    chrome.tabs.sendMessage(tab.id, {
      type: 'sonic:send',
      webp: message.webp,
      audio: message.audio,
      seconds: message.seconds,
      side: message.side,
      destination: message.destination,
    }),
    125_000,
    SEND_TIMEOUT,
  )
  return result ?? SEND_NO_CONTENT
}

async function handleLibrary(message: ExternalMessage): Promise<unknown> {
  try {
    switch (message.type) {
      case 'sonic:library:list':
        return { ok: true, items: await listLibraryMeta() }
      case 'sonic:library:get': {
        if (typeof message.id !== 'string') return { ok: false, code: 'library-invalid' }
        const record = await getLibraryRecord(message.id)
        return record ? { ok: true, item: await serializeRecord(record) } : { ok: false, code: 'not-found' }
      }
      case 'sonic:library:save': {
        const item = message.item
        if (
          !item ||
          typeof item.id !== 'string' ||
          typeof item.title !== 'string' ||
          typeof item.webp !== 'string' ||
          typeof item.audio !== 'string'
        ) {
          return { ok: false, code: 'library-invalid' }
        }
        await putLibraryRecord(deserializeRecord(item))
        return { ok: true }
      }
      case 'sonic:library:favorite': {
        if (typeof message.id !== 'string' || typeof message.favorite !== 'boolean') return { ok: false, code: 'library-invalid' }
        const record = await favoriteLibraryRecord(message.id, message.favorite)
        return record ? { ok: true, item: await serializeRecord(record) } : { ok: false, code: 'not-found' }
      }
      case 'sonic:library:remove': {
        if (typeof message.id !== 'string') return { ok: false, code: 'library-invalid' }
        await deleteLibraryRecord(message.id)
        return { ok: true }
      }
      case 'sonic:library:clear':
        await clearLibraryRecords()
        return { ok: true }
      case 'sonic:library:usage':
        return { ok: true, usage: await libraryStorageEstimate() }
      default:
        return { ok: false, code: 'library-unknown' }
    }
  } catch (error) {
    return { ok: false, code: 'library-failed', detail: String((error as Error)?.message ?? error) }
  }
}

chrome.runtime.onMessageExternal.addListener(
  (message: ExternalMessage, sender, sendResponse: (response: unknown) => void) => {
    if (!isAllowed(sender)) {
      sendResponse({ ok: false, code: 'private', detail: 'This origin is not allowed to talk to SonicSticker.' })
      return
    }
    if (message?.type === 'sonic:ping') {
      sendResponse({ ok: true, version: chrome.runtime.getManifest().version })
      return
    }
    if (message?.type === 'sonic:status') {
      readStatus().then(sendResponse)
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
      send(message).then(sendResponse)
      return true
    }
    if (message?.type?.startsWith('sonic:library:')) {
      handleLibrary(message).then(sendResponse)
      return true
    }
  },
)

function enablePanelOnAction(): void {
  chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true }).catch(() => undefined)
}

enablePanelOnAction()
chrome.runtime.onInstalled.addListener(() => {
  enablePanelOnAction()
})

export {}
