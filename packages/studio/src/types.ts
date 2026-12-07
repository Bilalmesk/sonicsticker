export type SourceKind = 'video' | 'image' | 'animation'
export type SoundMode = 'video' | 'upload' | 'mic' | 'preset'
export type Destination = 'open-chat' | 'own-chat' | 'own-chat-forward'

export interface SourceAsset {
  file: File
  kind: SourceKind
  url: string
  width: number
  height: number
  /** Seconds. A still picture is 0. */
  duration: number
  hasAudio: boolean
}

export interface SoundAsset {
  file: Blob
  name: string
  url: string
  duration: number
  peaks: number[]
  peakMax: number
  mode: SoundMode
  presetId?: string
}

export interface ChatStatus {
  ready: boolean
  chat?: string | null
  isGroup?: boolean
  missing?: string[]
  reason?: 'no-tab' | 'not-signed-in' | 'whatsapp-changed' | 'extension-missing' | 'content-missing' | null
  detail?: string
}

export interface SendResult {
  ok: boolean
  code?: string
  detail?: string
  forwarding?: boolean
  chat?: string | null
}

export interface SendableSticker {
  webp: Blob
  audio: Blob
  seconds: number
  side: number
}

export interface WhatsAppAdapter {
  /** `panel` talks straight to the WhatsApp tab; `web` talks to the extension. */
  kind: 'panel' | 'web'
  /** Whether the sending route exists at all (extension installed, WhatsApp tab open). */
  available(): Promise<boolean>
  status(): Promise<ChatStatus>
  send(sticker: SendableSticker, destination: Destination): Promise<SendResult>
  openWhatsApp?(): void
  reloadWhatsApp?(): void
}

export interface SavedSticker {
  id: string
  title: string
  createdAt: number
  seconds: number
  side: number
  webp: Blob
  audio: Blob
  favorite: boolean
  packName?: string
  publisher?: string
  fps?: number
  quality?: number
  frames?: number
}

export interface StickerSettings {
  packName: string
  publisher: string
  autosave: boolean
  destination: Destination
  fit: 'loop' | 'freeze'
  shape: 'cover' | 'contain'
  emoji: string
}

export const DEFAULT_SETTINGS: StickerSettings = {
  packName: '',
  publisher: '',
  autosave: true,
  destination: 'open-chat',
  fit: 'loop',
  shape: 'cover',
  emoji: '🔊',
}

export const EMOJI_CHOICES = ['🔊', '😂', '🔥', '💀', '🎉', '😎', '👀', '💅', '🤌', '🫠', '🥁', '🎧']

export const MAX_CLIP_SECONDS = 30
export const RECOMMENDED_SECONDS = 10

export interface StudioProps {
  variant?: 'web' | 'panel'
  adapter?: WhatsAppAdapter | null
  onInstallExtension?: () => void
  initialView?: 'create' | 'library'
  themeToggle?: {
    theme: 'light' | 'dark'
    onToggle: () => void
  }
}
