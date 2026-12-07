import { StickerError, isAnimationFile, probeAudio, probeImage, probeVideo } from '@sonicsticker/core'
import type { SoundAsset, SoundMode, SourceAsset } from '../types'
import { fileTitle } from './format'

export const VIDEO_ACCEPT = 'video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v'
export const IMAGE_ACCEPT = 'image/*,.gif,.webp,.png,.apng,.jpg,.jpeg'
export const AUDIO_ACCEPT = 'audio/*,.mp3,.wav,.ogg,.oga,.opus,.m4a,.aac,.flac'
export const VISUAL_ACCEPT = `${VIDEO_ACCEPT},${IMAGE_ACCEPT}`

const VIDEO_EXT = /\.(mp4|webm|mov|m4v|mkv|avi)$/i
const SOUND_EXT = /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|mp4|webm|mov|m4v)$/i

export function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || VIDEO_EXT.test(file.name)
}

export function isSoundFile(file: File): boolean {
  return file.type.startsWith('audio/') || SOUND_EXT.test(file.name)
}

export function browserCanEncode(): boolean {
  return (
    typeof window !== 'undefined' &&
    'AudioEncoder' in window &&
    typeof OfflineAudioContext !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined'
  )
}

export async function loadSource(file: File): Promise<SourceAsset> {
  const url = URL.createObjectURL(file)
  try {
    if (isVideoFile(file)) {
      const [video, audio] = await Promise.all([probeVideo(file), probeAudio(file).catch(() => null)])
      return {
        file,
        kind: 'video',
        url,
        width: video.width,
        height: video.height,
        duration: Math.max(0.1, video.duration),
        hasAudio: Boolean(audio && audio.duration > 0.05),
      }
    }
    const image = await probeImage(file)
    return {
      file,
      kind: image.animated ? 'animation' : 'image',
      url,
      width: image.width,
      height: image.height,
      duration: image.animated ? 0 : 0,
      hasAudio: false,
    }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

function compactPeaks(peaks: Float32Array, max = 220): { peaks: number[]; peakMax: number } {
  const source = Array.from(peaks)
  const step = Math.max(1, Math.ceil(source.length / max))
  const out: number[] = []
  let peakMax = 0
  for (let i = 0; i < source.length; i += step) {
    let value = 0
    for (let j = i; j < Math.min(source.length, i + step); j++) value = Math.max(value, source[j] ?? 0)
    out.push(value)
    if (value > peakMax) peakMax = value
  }
  return { peaks: out, peakMax: peakMax || 1 }
}

export async function makeSoundAsset(
  file: Blob,
  mode: SoundMode,
  options: { name?: string; presetId?: string } = {},
): Promise<SoundAsset> {
  const probe = await probeAudio(file)
  if (!(probe.duration > 0.05)) throw new StickerError('unreadable-audio', 'That file has no sound in it.')
  const { peaks, peakMax } = compactPeaks(probe.peaks)
  return {
    file,
    name: options.name ?? ('name' in file ? fileTitle(String((file as File).name)) : 'Recorded sound'),
    url: URL.createObjectURL(file),
    duration: probe.duration,
    peaks,
    peakMax,
    mode,
    presetId: options.presetId,
  }
}

export function revokeSound(sound: SoundAsset | null): void {
  if (sound) URL.revokeObjectURL(sound.url)
}

export function revokeSource(source: SourceAsset | null): void {
  if (source) URL.revokeObjectURL(source.url)
}

export function audioErrorMessage(error: unknown): string {
  if (error instanceof StickerError) {
    switch (error.code) {
      case 'unreadable-audio':
        return "That sound can't be decoded here. Try MP3, WAV, M4A or OGG."
      case 'too-long':
        return 'That sound is too long. Keep the sticker under 30 seconds.'
      case 'unsupported-browser':
        return 'This browser is missing WebCodecs audio. Use Chrome, Edge or Brave.'
      default:
        return error.message
    }
  }
  return error instanceof Error ? error.message : 'Something went wrong reading that file.'
}
