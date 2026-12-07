import { clear, createStore, del, entries, get, set } from 'idb-keyval'
import type { SavedSticker } from '../types'

const store = createStore('sonicsticker', 'stickers')

/**
 * The website cannot open the extension's IndexedDB directly, because IndexedDB is origin-isolated.
 * The web app installs a transport that proxies to the extension; the extension panel uses the
 * local store below (the same database the extension background reads).
 */
export interface LibraryTransport {
  list(): Promise<SavedSticker[]>
  get(id: string): Promise<SavedSticker | undefined>
  save(sticker: SavedSticker): Promise<void>
  remove(id: string): Promise<void>
  favorite(id: string, favorite: boolean): Promise<SavedSticker | undefined>
  clear(): Promise<void>
  usage(): Promise<{ usage: number; quota: number } | null>
}

let transport: LibraryTransport | null = null

export function configureLibraryTransport(next: LibraryTransport | null): void {
  transport = next
}

export function libraryTransportActive(): boolean {
  return transport !== null
}

export async function listLocalLibrary(): Promise<SavedSticker[]> {
  const all = await entries<string, SavedSticker>(store)
  return all
    .map(([, value]) => value)
    .filter((value): value is SavedSticker => Boolean(value?.id && value.webp && value.audio))
    .sort((a, b) => b.createdAt - a.createdAt)
}

export async function saveLocalSticker(sticker: SavedSticker): Promise<void> {
  await set(sticker.id, sticker, store)
}

export async function removeLocalSticker(id: string): Promise<void> {
  await del(id, store)
}

export async function getLocalSticker(id: string): Promise<SavedSticker | undefined> {
  return get<SavedSticker>(id, store)
}

export async function setLocalFavorite(id: string, favorite: boolean): Promise<SavedSticker | undefined> {
  const sticker = await getLocalSticker(id)
  if (!sticker) return undefined
  const next = { ...sticker, favorite }
  await saveLocalSticker(next)
  return next
}

export async function clearLocalLibrary(): Promise<void> {
  await clear(store)
}

export async function localLibraryUsage(): Promise<{ usage: number; quota: number } | null> {
  if (!navigator.storage?.estimate) return null
  try {
    const estimate = await navigator.storage.estimate()
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }
  } catch {
    return null
  }
}

export async function listLibrary(): Promise<SavedSticker[]> {
  return transport ? transport.list() : listLocalLibrary()
}

export async function getFromLibrary(id: string): Promise<SavedSticker | undefined> {
  return transport ? transport.get(id) : getLocalSticker(id)
}

export async function saveToLibrary(sticker: SavedSticker): Promise<void> {
  return transport ? transport.save(sticker) : saveLocalSticker(sticker)
}

export async function removeFromLibrary(id: string): Promise<void> {
  return transport ? transport.remove(id) : removeLocalSticker(id)
}

export async function setFavorite(id: string, favorite: boolean): Promise<SavedSticker | undefined> {
  return transport ? transport.favorite(id, favorite) : setLocalFavorite(id, favorite)
}

export async function clearLibrary(): Promise<void> {
  return transport ? transport.clear() : clearLocalLibrary()
}

export async function libraryUsage(): Promise<{ usage: number; quota: number } | null> {
  return transport ? transport.usage() : localLibraryUsage()
}
