import { clear, createStore, del, entries, get, set } from 'idb-keyval'
import type { SavedSticker } from '../types'

const store = createStore('sonicsticker', 'stickers')

export async function listLibrary(): Promise<SavedSticker[]> {
  const all = await entries<string, SavedSticker>(store)
  return all
    .map(([, value]) => value)
    .filter((value): value is SavedSticker => Boolean(value?.id && value.webp && value.audio))
    .sort((a, b) => b.createdAt - a.createdAt)
}

export async function saveToLibrary(sticker: SavedSticker): Promise<void> {
  await set(sticker.id, sticker, store)
}

export async function removeFromLibrary(id: string): Promise<void> {
  await del(id, store)
}

export async function getFromLibrary(id: string): Promise<SavedSticker | undefined> {
  return get<SavedSticker>(id, store)
}

export async function setFavorite(id: string, favorite: boolean): Promise<SavedSticker | undefined> {
  const sticker = await getFromLibrary(id)
  if (!sticker) return undefined
  const next = { ...sticker, favorite }
  await saveToLibrary(next)
  return next
}

export async function clearLibrary(): Promise<void> {
  await clear(store)
}

export async function libraryUsage(): Promise<{ usage: number; quota: number } | null> {
  if (!navigator.storage?.estimate) return null
  try {
    const estimate = await navigator.storage.estimate()
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }
  } catch {
    return null
  }
}
