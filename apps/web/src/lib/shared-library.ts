import {
  base64ToBytes,
  blobToBase64,
  clearLocalLibrary,
  configureLibraryTransport,
  getLocalSticker,
  listLocalLibrary,
  localLibraryUsage,
  removeLocalSticker,
  saveLocalSticker,
  setLocalFavorite,
  type LibraryTransport,
  type SavedSticker,
} from '@sonicsticker/studio'
import { extensionSupportsLibrary, sendToExtension } from './adapter'

type StickerMeta = Omit<SavedSticker, 'webp' | 'audio'>
type SerializedSticker = StickerMeta & { webp: string; audio: string }

interface ListResponse {
  ok: boolean
  items?: StickerMeta[]
}

interface GetResponse {
  ok: boolean
  item?: SerializedSticker
}

interface FavoriteResponse {
  ok: boolean
  item?: SerializedSticker
}

const SYNC_FLAG = 'sonicsticker:shared-library:v2'
export const LIBRARY_CHANGED_EVENT = 'sonicsticker:library-changed'

async function serialize(sticker: SavedSticker): Promise<SerializedSticker> {
  const { webp, audio, ...meta } = sticker
  return { ...meta, webp: await blobToBase64(webp), audio: await blobToBase64(audio) }
}

function deserialize(item: SerializedSticker): SavedSticker {
  const webp = base64ToBytes(item.webp)
  const audio = base64ToBytes(item.audio)
  return {
    ...item,
    webp: new Blob([webp as BlobPart], { type: 'image/webp' }),
    audio: new Blob([audio as BlobPart], { type: 'audio/ogg; codecs=opus' }),
  }
}

async function extensionList(): Promise<SavedSticker[] | null> {
  const meta = await sendToExtension<ListResponse>({ type: 'sonic:library:list' }, 8000)
  if (!meta?.ok || !Array.isArray(meta.items)) return null
  const items: SavedSticker[] = []
  // Each sticker is its own message, so a big library never becomes one giant postMessage.
  for (let i = 0; i < meta.items.length; i += 4) {
    const batch = meta.items.slice(i, i + 4)
    const replies = await Promise.all(
      batch.map((entry) => sendToExtension<GetResponse>({ type: 'sonic:library:get', id: entry.id }, 30_000)),
    )
    for (const reply of replies) {
      if (reply?.ok && reply.item) items.push(deserialize(reply.item))
    }
  }
  return items
}

async function saveRemote(sticker: SavedSticker): Promise<boolean> {
  const reply = await sendToExtension<{ ok: boolean }>({ type: 'sonic:library:save', item: await serialize(sticker) }, 30_000)
  return reply?.ok === true
}

const extensionTransport: LibraryTransport = {
  async list() {
    if (!(await extensionSupportsLibrary())) return listLocalLibrary()
    const remote = await extensionList()
    return remote ?? listLocalLibrary()
  },

  async get(id) {
    if (!(await extensionSupportsLibrary())) return getLocalSticker(id)
    const reply = await sendToExtension<GetResponse>({ type: 'sonic:library:get', id }, 30_000)
    if (reply?.ok && reply.item) return deserialize(reply.item)
    return getLocalSticker(id)
  },

  async save(sticker) {
    if (!(await extensionSupportsLibrary())) {
      await saveLocalSticker(sticker)
      return
    }
    if (!(await saveRemote(sticker))) await saveLocalSticker(sticker)
  },

  async remove(id) {
    if (!(await extensionSupportsLibrary())) {
      await removeLocalSticker(id)
      return
    }
    const reply = await sendToExtension<{ ok: boolean }>({ type: 'sonic:library:remove', id }, 15_000)
    if (!reply?.ok) await removeLocalSticker(id)
    else await removeLocalSticker(id).catch(() => undefined)
  },

  async favorite(id, favorite) {
    if (!(await extensionSupportsLibrary())) return setLocalFavorite(id, favorite)
    const reply = await sendToExtension<FavoriteResponse>({ type: 'sonic:library:favorite', id, favorite }, 30_000)
    if (reply?.ok && reply.item) {
      await setLocalFavorite(id, favorite).catch(() => undefined)
      return deserialize(reply.item)
    }
    return setLocalFavorite(id, favorite)
  },

  async clear() {
    if (!(await extensionSupportsLibrary())) {
      await clearLocalLibrary()
      return
    }
    const reply = await sendToExtension<{ ok: boolean }>({ type: 'sonic:library:clear' }, 15_000)
    if (!reply?.ok) await clearLocalLibrary()
    else await clearLocalLibrary().catch(() => undefined)
  },

  async usage() {
    if (!(await extensionSupportsLibrary())) return localLibraryUsage()
    const reply = await sendToExtension<{ ok: boolean; usage?: { usage: number; quota: number } | null }>(
      { type: 'sonic:library:usage' },
      8000,
    )
    return reply?.ok ? (reply.usage ?? null) : localLibraryUsage()
  },
}

async function migrateLocalToExtension(): Promise<void> {
  if (!(await extensionSupportsLibrary(true))) return
  try {
    if (localStorage.getItem(SYNC_FLAG) === '1') return
    const local = await listLocalLibrary()
    let allSaved = true
    for (const sticker of local) {
      if (!(await saveRemote(sticker))) {
        allSaved = false
        break
      }
    }
    if (!allSaved) return
    localStorage.setItem(SYNC_FLAG, '1')
    window.dispatchEvent(new Event(LIBRARY_CHANGED_EVENT))
  } catch {
    // Try again on the next page load. Saving is keyed by id, so a retry cannot duplicate.
  }
}

/**
 * Call once before rendering. It does not block the app: every operation checks the extension
 * on demand, and the one-time migration copies existing web stickers into the extension library.
 */
export function initSharedLibrary(): void {
  configureLibraryTransport(extensionTransport)
  void migrateLocalToExtension()
}
