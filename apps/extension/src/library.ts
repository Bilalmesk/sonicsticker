/**
 * The extension's sticker library, shared by the side panel (which writes it through idb-keyval)
 * and this background service worker (which serves it to the website through external messages).
 * IndexedDB is available in a service worker and survives restarts.
 */

export interface LibraryMeta {
  id: string
  title: string
  createdAt: number
  seconds: number
  side: number
  favorite: boolean
  packName?: string
  publisher?: string
  fps?: number
  quality?: number
  frames?: number
}

export interface LibraryRecord extends LibraryMeta {
  webp: Blob
  audio: Blob
}

export interface SerializedRecord extends LibraryMeta {
  webp: string
  audio: string
}

const DB_NAME = 'sonicsticker'
const STORE = 'stickers'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open the sticker library'))
  })
}

function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const request = run(tx.objectStore(STORE))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error ?? new Error('Library request failed'))
        tx.oncomplete = () => db.close()
        tx.onerror = () => {
          db.close()
          reject(tx.error ?? new Error('Library transaction failed'))
        }
      }),
  )
}

export function toMeta(record: LibraryMeta): LibraryMeta {
  return {
    id: record.id,
    title: record.title,
    createdAt: record.createdAt,
    seconds: record.seconds,
    side: record.side,
    favorite: Boolean(record.favorite),
    packName: record.packName,
    publisher: record.publisher,
    fps: record.fps,
    quality: record.quality,
    frames: record.frames,
  }
}

export async function listLibraryMeta(): Promise<LibraryMeta[]> {
  const rows = await transaction<LibraryRecord[]>('readonly', (store) => store.getAll())
  return rows
    .filter((record) => record?.id && record.webp instanceof Blob && record.audio instanceof Blob)
    .map(toMeta)
    .sort((a, b) => b.createdAt - a.createdAt)
}

export async function getLibraryRecord(id: string): Promise<LibraryRecord | undefined> {
  const record = await transaction<LibraryRecord | undefined>('readonly', (store) => store.get(id))
  return record?.id ? record : undefined
}

export async function putLibraryRecord(record: LibraryRecord): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    openDb().then((db) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(record, record.id)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        reject(tx.error ?? new Error('Could not save the sticker'))
      }
      tx.onabort = () => {
        db.close()
        reject(tx.error ?? new Error('Could not save the sticker'))
      }
    }, reject)
  })
}

export async function deleteLibraryRecord(id: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    openDb().then((db) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(id)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        reject(tx.error ?? new Error('Could not delete the sticker'))
      }
    }, reject)
  })
}

export async function clearLibraryRecords(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    openDb().then((db) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).clear()
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        reject(tx.error ?? new Error('Could not clear the library'))
      }
    }, reject)
  })
}

export async function favoriteLibraryRecord(id: string, favorite: boolean): Promise<LibraryRecord | undefined> {
  const record = await getLibraryRecord(id)
  if (!record) return undefined
  const next = { ...record, favorite }
  await putLibraryRecord(next)
  return next
}

export async function libraryStorageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (!navigator.storage?.estimate) return null
  try {
    const estimate = await navigator.storage.estimate()
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }
  } catch {
    return null
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return blob.arrayBuffer().then((buffer) => {
    const bytes = new Uint8Array(buffer)
    let binary = ''
    const chunk = 0x8000
    for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
    return btoa(binary)
  })
}

function base64ToBlob(base64: string, type: string): Blob {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type })
}

export async function serializeRecord(record: LibraryRecord): Promise<SerializedRecord> {
  return {
    ...toMeta(record),
    webp: await blobToBase64(record.webp),
    audio: await blobToBase64(record.audio),
  }
}

export function deserializeRecord(record: SerializedRecord): LibraryRecord {
  return {
    ...toMeta(record),
    webp: base64ToBlob(record.webp, 'image/webp'),
    audio: base64ToBlob(record.audio, 'audio/ogg; codecs=opus'),
  }
}
