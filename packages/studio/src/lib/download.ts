import JSZip from 'jszip'
import type { SendableSticker, StickerSettings } from '../types'
import { slugify } from './format'

type DownloadableSticker = SendableSticker & {
  fps?: number
  quality?: number
  frames?: number
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

function baseName(settings: StickerSettings, seconds: number): string {
  const title = settings.packName.trim() || 'sonicsticker'
  return `${slugify(title)}-${Math.round(seconds)}s`
}

export function downloadWebp(sticker: DownloadableSticker, settings: StickerSettings): void {
  downloadBlob(sticker.webp, `${baseName(settings, sticker.seconds)}.webp`)
}

export function downloadAudio(sticker: DownloadableSticker, settings: StickerSettings): void {
  downloadBlob(sticker.audio, `${baseName(settings, sticker.seconds)}.ogg`)
}

/** A portable project folder: both files WhatsApp needs, the settings and a short read-me. */
export async function downloadBundle(sticker: DownloadableSticker, settings: StickerSettings): Promise<void> {
  const name = baseName(settings, sticker.seconds)
  const zip = new JSZip()
  zip.file(`${name}.webp`, sticker.webp)
  zip.file(`${name}.ogg`, sticker.audio)
  zip.file(
    'project.json',
    JSON.stringify(
      {
        app: 'SonicSticker',
        version: 1,
        seconds: Number(sticker.seconds.toFixed(3)),
        side: sticker.side,
        fps: sticker.fps,
        frames: sticker.frames,
        quality: sticker.quality,
        packName: settings.packName,
        publisher: settings.publisher,
        createdAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  )
  zip.file(
    'READ-ME.txt',
    [
      'SonicSticker sound sticker',
      '=========================',
      '',
      'This folder holds the two files WhatsApp uses for a sound sticker:',
      `  ${name}.webp  the animated sticker`,
      `  ${name}.ogg   the Opus sound`,
      '',
      `Length: ${Math.round(sticker.seconds * 1000) / 1000} s`,
      `Size:   ${Math.round(sticker.webp.size / 1024)} KB sticker + ${Math.round(sticker.audio.size / 1024)} KB sound`,
      '',
      'The easiest way to send it is the SonicSticker Chrome extension:',
      'open web.whatsapp.com, open a chat, then send the sticker from the panel.',
      'The web studio can also send it if the extension is installed.',
      '',
      'WhatsApp sound stickers need a recent WhatsApp version. The recipient',
      'may see only the animation until their app is updated.',
      '',
      'SonicSticker is unofficial and not affiliated with WhatsApp or Meta.',
    ].join('\n'),
  )
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
  downloadBlob(blob, `${name}.zip`)
}
