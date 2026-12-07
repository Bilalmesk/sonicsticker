import type { ChatStatus, Destination, SendResult, SendableSticker, WhatsAppAdapter } from '@sonicsticker/studio'

const WHATSAPP = 'https://web.whatsapp.com/*'

function timeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms)
  })
  return Promise.race([promise.catch(() => fallback), late]).finally(() => {
    if (timer !== undefined) clearTimeout(timer)
  })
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
    // best effort
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(binary)
}

async function encode(blob: Blob): Promise<string> {
  return toBase64(new Uint8Array(await blob.arrayBuffer()))
}

export function createPanelAdapter(): WhatsAppAdapter {
  return {
    kind: 'panel',
    async available() {
      return Boolean(await findTab())
    },
    async status(): Promise<ChatStatus> {
      const tab = await findTab()
      if (tab?.id === undefined) return { ready: false, reason: 'no-tab' }
      const result = await timeout<ChatStatus>(
        chrome.tabs.sendMessage(tab.id, { type: 'sonic:status' }) as Promise<ChatStatus>,
        6500,
        { ready: false, reason: 'content-missing' },
      )
      return result ?? { ready: false, reason: 'content-missing' }
    },
    async send(sticker: SendableSticker, destination: Destination): Promise<SendResult> {
      const tab = await findTab()
      if (tab?.id === undefined) return { ok: false, code: 'no-tab' }
      await focusTab(tab)
      const [webp, audio] = await Promise.all([encode(sticker.webp), encode(sticker.audio)])
      const result = await timeout<SendResult>(
        chrome.tabs.sendMessage(tab.id, {
          type: 'sonic:send',
          webp,
          audio,
          seconds: sticker.seconds,
          side: sticker.side,
          destination,
        }) as Promise<SendResult>,
        125_000,
        { ok: false, code: 'timeout', detail: 'WhatsApp Web did not answer in time.' },
      )
      return result ?? { ok: false, code: 'content-missing', detail: 'Reload WhatsApp Web after installing the extension.' }
    },
    openWhatsApp() {
      void (async () => {
        const tab = await findTab()
        if (tab?.id !== undefined) {
          await focusTab(tab)
          return
        }
        await chrome.tabs.create({ url: 'https://web.whatsapp.com/' })
      })()
    },
    reloadWhatsApp() {
      void (async () => {
        const tab = await findTab()
        if (tab?.id !== undefined) {
          await chrome.tabs.reload(tab.id)
          await focusTab(tab)
        } else {
          await chrome.tabs.create({ url: 'https://web.whatsapp.com/' })
        }
      })()
    },
  }
}
