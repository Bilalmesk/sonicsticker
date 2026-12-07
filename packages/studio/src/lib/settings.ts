import { DEFAULT_SETTINGS, type Destination, type StickerSettings } from '../types'

const KEY = 'sonicsticker:settings:v1'

function isDestination(value: unknown): value is Destination {
  return value === 'open-chat' || value === 'own-chat' || value === 'own-chat-forward'
}

export function loadSettings(): StickerSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<StickerSettings>
    return {
      packName: typeof parsed.packName === 'string' ? parsed.packName.slice(0, 120) : '',
      publisher: typeof parsed.publisher === 'string' ? parsed.publisher.slice(0, 120) : '',
      autosave: parsed.autosave !== false,
      destination: isDestination(parsed.destination) ? parsed.destination : DEFAULT_SETTINGS.destination,
      fit: parsed.fit === 'freeze' ? 'freeze' : 'loop',
      shape: parsed.shape === 'contain' ? 'contain' : 'cover',
      emoji: typeof parsed.emoji === 'string' && parsed.emoji.length <= 8 ? parsed.emoji : DEFAULT_SETTINGS.emoji,
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: StickerSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // A full or blocked localStorage should not break the studio.
  }
}
