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

export interface PhoneBotConfig {
  url: string
  token: string
  /** Optional phone number with country code, or a JID. Empty sends to your own chat. */
  to?: string
}

export interface PhoneBotTest {
  ok: boolean
  connected?: boolean
  me?: string | null
  qr?: string | null
  detail?: string
}

export interface PhoneBotPair {
  ok: boolean
  code?: string
  detail?: string
}

/**
 * The live site cannot insert a sound sticker into WhatsApp by itself.
 * A self-hosted companion bot can: it links WhatsApp as a device and sends
 * the WebP + Opus pair through the same protobuf path as the desktop bridge.
 */
export interface PhoneBotBridge {
  load(): PhoneBotConfig | null
  save(config: PhoneBotConfig | null): void
  test(config: PhoneBotConfig): Promise<PhoneBotTest>
  pair(phone: string, config: PhoneBotConfig): Promise<PhoneBotPair>
  send(sticker: SendableSticker, config: PhoneBotConfig): Promise<SendResult>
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
  phoneBot?: PhoneBotBridge | null
  themeToggle?: {
    theme: 'light' | 'dark'
    onToggle: () => void
  }
}
