import { StickerError, createSoundSticker, isStickerError, type SoundSticker, type Stage } from '@sonicsticker/core'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  MAX_CLIP_SECONDS,
  RECOMMENDED_SECONDS,
  type SavedSticker,
  type SoundAsset,
  type SourceAsset,
  type StickerSettings,
} from '../types'
import { stopPreview } from '../lib/audio-preview'
import { clamp, fileTitle, uid } from '../lib/format'
import { clampCropView, cropRectFor, DEFAULT_CROP_VIEW, type CropView } from '../lib/crop'
import { getFromLibrary, saveToLibrary } from '../lib/library'
import {
  audioErrorMessage,
  browserCanEncode,
  loadSource,
  makeSoundAsset,
  revokeSound,
  revokeSource,
} from '../lib/media'
import { getPreset, renderPreset } from '../lib/presets'
import { loadSettings, saveSettings } from '../lib/settings'
import { useRecorder } from './useRecorder'

interface Trim {
  start: number
  end: number
}

const STAGE_LABEL: Record<Stage, string> = {
  sound: 'Encoding the sound',
  reading: 'Reading the frames',
  sizing: 'Choosing the size',
  encoding: 'Packing the sticker',
}

export const stageLabel = (stage: Stage | null): string => (stage ? STAGE_LABEL[stage] : 'Preparing')

export function friendlyStickerError(error: unknown): string {
  if (isStickerError(error)) {
    switch (error.code) {
      case 'too-long':
        return 'That clip is too long. Sound stickers work best under 10 seconds, and top out at 30.'
      case 'too-large':
        return 'The sticker cannot fit in 500 KB. Try a shorter clip, or one with less movement.'
      case 'unreadable-video':
        return "This browser can't read that video. Try MP4 or WebM."
      case 'unreadable-image':
        return "This browser can't read that image. Try a PNG, JPG, GIF or WebP."
      case 'unreadable-audio':
        return "This browser can't decode that sound. Try MP3, WAV, M4A or OGG."
      case 'unsupported-browser':
        return 'This browser is missing a media API SonicSticker needs. Use a recent Chrome, Edge, Brave or Chromium browser.'
      case 'no-picture':
        return 'That video has no picture track.'
      case 'timeout':
        return 'The browser took too long to read that file. Try a shorter clip.'
      case 'audio-out-of-range':
        return 'That sound is shorter than the part you selected. Pick a smaller range.'
      default:
        return error.message
    }
  }
  return error instanceof Error ? error.message : 'Something went wrong making the sticker.'
}

export function useStudio() {
  const [source, setSource] = useState<SourceAsset | null>(null)
  const [sound, setSound] = useState<SoundAsset | null>(null)
  const [clip, setClipState] = useState<Trim>({ start: 0, end: 0 })
  const [soundTrim, setSoundTrimState] = useState<Trim>({ start: 0, end: 0 })
  const [cropView, setCropViewState] = useState<CropView>({ ...DEFAULT_CROP_VIEW })
  const [settings, setSettingsState] = useState<StickerSettings>(() => loadSettings())
  const [result, setResult] = useState<SoundSticker | null>(null)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState<Stage | null>(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [sourceBusy, setSourceBusy] = useState(false)
  const [soundBusy, setSoundBusy] = useState(false)
  const [supported] = useState(() => browserCanEncode())
  const [saving, setSaving] = useState(false)

  const sourceRef = useRef<SourceAsset | null>(null)
  const soundRef = useRef<SoundAsset | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const savedIdRef = useRef<string | null>(null)
  const savingRef = useRef(false)

  const replaceSource = useCallback((next: SourceAsset | null) => {
    revokeSource(sourceRef.current)
    sourceRef.current = next
    setSource(next)
  }, [])

  const replaceSound = useCallback((next: SoundAsset | null) => {
    revokeSound(soundRef.current)
    soundRef.current = next
    setSound(next)
  }, [])

  const updateSettings = useCallback((patch: Partial<StickerSettings>) => {
    setSettingsState((current) => {
      const next = { ...current, ...patch }
      saveSettings(next)
      return next
    })
  }, [])

  const duration = Math.max(0, +(soundTrim.end - soundTrim.start).toFixed(3))
  const visualDuration = Math.max(0, +(clip.end - clip.start).toFixed(3))
  const resultUrl = useMemo(() => (result ? URL.createObjectURL(result.webp) : null), [result])

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl)
    }
  }, [resultUrl])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      revokeSource(sourceRef.current)
      revokeSound(soundRef.current)
      stopPreview()
    }
  }, [])

  const acceptRecording = useCallback(
    async (blob: Blob) => {
      setError(null)
      try {
        const asset = await makeSoundAsset(blob, 'mic', { name: 'Voice note' })
        replaceSound(asset)
        setSoundTrimState({ start: 0, end: Math.min(asset.duration, MAX_CLIP_SECONDS) })
        setResult(null)
      } catch (cause) {
        setError(audioErrorMessage(cause))
      }
    },
    [replaceSound],
  )

  const recorder = useRecorder(acceptRecording, MAX_CLIP_SECONDS)

  const selectSource = useCallback(
    async (file: File) => {
      setSourceBusy(true)
      setError(null)
      setNotice(null)
      setResult(null)
      try {
        const next = await loadSource(file)
        replaceSource(next)
        setCropViewState({ ...DEFAULT_CROP_VIEW })
        const end = next.kind === 'video' ? Math.min(next.duration, RECOMMENDED_SECONDS) : 0
        setClipState({ start: 0, end })
        if (next.kind === 'video' && next.hasAudio) {
          setSoundBusy(true)
          try {
            const asset = await makeSoundAsset(next.file, 'video', { name: 'Original sound' })
            replaceSound(asset)
            setSoundTrimState({ start: 0, end: Math.min(end || asset.duration, asset.duration) })
          } finally {
            setSoundBusy(false)
          }
        } else if (soundRef.current?.mode === 'video') {
          replaceSound(null)
          setSoundTrimState({ start: 0, end: 0 })
        }
      } catch (cause) {
        setError(friendlyStickerError(cause))
      } finally {
        setSourceBusy(false)
      }
    },
    [replaceSound, replaceSource],
  )

  const chooseVideoSound = useCallback(async (): Promise<SoundAsset | null> => {
    if (!source || !source.hasAudio) {
      setError('This clip has no sound of its own. Pick a file, a preset or record a voice note.')
      return null
    }
    setSoundBusy(true)
    setError(null)
    try {
      const asset = await makeSoundAsset(source.file, 'video', { name: 'Original sound' })
      replaceSound(asset)
      const end = Math.min(clip.end || source.duration, asset.duration)
      setSoundTrimState({ start: Math.min(clip.start, end), end })
      setResult(null)
      return asset
    } catch (cause) {
      setError(audioErrorMessage(cause))
      return null
    } finally {
      setSoundBusy(false)
    }
  }, [clip.end, clip.start, replaceSound, source])

  const chooseUpload = useCallback(
    async (file: File): Promise<SoundAsset | null> => {
      setSoundBusy(true)
      setError(null)
      setNotice(null)
      try {
        const asset = await makeSoundAsset(file, 'upload', { name: fileTitle(file.name) })
        replaceSound(asset)
        setSoundTrimState({ start: 0, end: Math.min(asset.duration, 10) })
        setResult(null)
        return asset
      } catch (cause) {
        setError(audioErrorMessage(cause))
        return null
      } finally {
        setSoundBusy(false)
      }
    },
    [replaceSound],
  )

  const choosePreset = useCallback(
    async (presetId: string): Promise<SoundAsset | null> => {
      const preset = getPreset(presetId)
      if (!preset) return null
      setSoundBusy(true)
      setError(null)
      setNotice(null)
      try {
        const blob = await renderPreset(presetId)
        const asset = await makeSoundAsset(blob, 'preset', { name: preset.name, presetId })
        replaceSound(asset)
        setSoundTrimState({ start: 0, end: Math.min(asset.duration, 10) })
        setResult(null)
        return asset
      } catch (cause) {
        setError(audioErrorMessage(cause))
        return null
      } finally {
        setSoundBusy(false)
      }
    },
    [replaceSound],
  )

  const setClip = useCallback((next: Trim) => {
    if (!source || source.kind !== 'video') return
    const start = clamp(next.start, 0, Math.max(0, source.duration - 0.2))
    const end = clamp(next.end, start + 0.2, Math.min(source.duration, start + MAX_CLIP_SECONDS))
    setClipState({ start, end })
    setSoundTrimState((current) => {
      if (soundRef.current?.mode !== 'video') return current
      return { start, end: Math.min(end, soundRef.current.duration) }
    })
    setResult(null)
  }, [source])

  const setSoundTrim = useCallback((next: Trim) => {
    if (!soundRef.current) return
    const max = Math.min(soundRef.current.duration, MAX_CLIP_SECONDS)
    const start = clamp(next.start, 0, Math.max(0, max - 0.3))
    const end = clamp(next.end, start + 0.3, max)
    setSoundTrimState({ start, end })
    setResult(null)
  }, [])

  const setCropView = useCallback((next: CropView) => {
    const current = sourceRef.current
    if (!current) return
    setCropViewState(clampCropView(next, current.width, current.height))
    setResult(null)
  }, [])

  const saveResult = useCallback(
    async (sticker: SoundSticker, force = false) => {
      if (!force && !settings.autosave) return
      if (savingRef.current) return
      savingRef.current = true
      setSaving(true)
      try {
        const id = savedIdRef.current ?? uid()
        savedIdRef.current = id
        const existing = await getFromLibrary(id).catch(() => undefined)
        const saved: SavedSticker = {
          id,
          title: settings.packName.trim() || (sourceRef.current ? fileTitle(sourceRef.current.file.name) : 'Sound sticker'),
          createdAt: existing?.createdAt ?? Date.now(),
          seconds: sticker.seconds,
          side: sticker.side,
          webp: sticker.webp,
          audio: sticker.audio,
          favorite: existing?.favorite ?? false,
          packName: settings.packName.trim() || undefined,
          publisher: settings.publisher.trim() || undefined,
          fps: sticker.fps,
          quality: sticker.quality,
          frames: sticker.frames,
        }
        await saveToLibrary(saved)
      } catch {
        setNotice('The sticker was made, but the library is full or blocked. You can still send or download it.')
      } finally {
        savingRef.current = false
        setSaving(false)
      }
    },
    [settings.autosave, settings.packName, settings.publisher],
  )

  const saveNow = useCallback(async () => {
    if (!result) return
    await saveResult(result, true)
    setNotice('Saved to your sticker library.')
  }, [result, saveResult])

  const discardResult = useCallback(() => {
    setResult(null)
    savedIdRef.current = null
    setNotice(null)
  }, [])

  const create = useCallback(async (): Promise<SoundSticker | null> => {
    if (busy) return null
    setError(null)
    setNotice(null)
    if (!source) {
      setError('Add a photo, GIF or video first.')
      return null
    }
    if (!sound) {
      setError('Pick a sound: the clip’s own audio, a file, a preset, or your voice.')
      return null
    }
    if (duration < 0.2) {
      setError('Make the sound range at least a fraction of a second.')
      return null
    }
    if (duration > MAX_CLIP_SECONDS) {
      setError(`Sound stickers can be up to ${MAX_CLIP_SECONDS} seconds. Trim the sound a little.`)
      return null
    }
    const controller = new AbortController()
    abortRef.current = controller
    setBusy(true)
    setStage(null)
    setProgress(0)
    setResult(null)
    savedIdRef.current = null
    try {
      const visual =
        source.kind === 'video'
          ? {
              kind: 'video' as const,
              file: source.file,
              start: clip.start,
              duration: Math.max(0.2, visualDuration),
              crop: settings.shape === 'cover' ? cropRectFor(source.width, source.height, cropView) : undefined,
            }
          : source.kind === 'animation'
            ? { kind: 'animation' as const, file: source.file, crop: settings.shape === 'cover' ? cropRectFor(source.width, source.height, cropView) : undefined }
            : { kind: 'image' as const, file: source.file, crop: settings.shape === 'cover' ? cropRectFor(source.width, source.height, cropView) : undefined }
      const sticker = await createSoundSticker({
        visual,
        audio: { file: sound.file, start: soundTrim.start, duration },
        shape: settings.shape,
        fit: settings.fit,
        packName: settings.packName.trim() || undefined,
        publisher: settings.publisher.trim() || undefined,
        emojis: [settings.emoji],
        signal: controller.signal,
        onProgress: (nextStage, fraction) => {
          setStage(nextStage)
          setProgress(fraction)
        },
      })
      setResult(sticker)
      setNotice('Sticker ready. Tap it to hear the sound.')
      await saveResult(sticker)
      return sticker
    } catch (cause) {
      if (isStickerError(cause) && cause.code === 'aborted') setNotice('Cancelled.')
      else setError(friendlyStickerError(cause))
      return null
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setBusy(false)
      setStage(null)
      setProgress(0)
    }
  }, [
    busy,
    clip.start,
    cropView,
    duration,
    saveResult,
    settings.emoji,
    settings.fit,
    settings.packName,
    settings.publisher,
    settings.shape,
    sound,
    soundTrim.start,
    source,
    visualDuration,
  ])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    replaceSource(null)
    replaceSound(null)
    setClipState({ start: 0, end: 0 })
    setSoundTrimState({ start: 0, end: 0 })
    setCropViewState({ ...DEFAULT_CROP_VIEW })
    setResult(null)
    setError(null)
    setNotice(null)
    savedIdRef.current = null
    stopPreview()
  }, [replaceSound, replaceSource])

  const clearError = useCallback(() => setError(null), [])
  const clearNotice = useCallback(() => setNotice(null), [])

  const canCreate = Boolean(source && sound && duration >= 0.2 && !busy && supported)

  return {
    source,
    sound,
    clip,
    soundTrim,
    cropView,
    settings,
    result,
    resultUrl,
    busy,
    stage,
    progress,
    error,
    notice,
    sourceBusy,
    soundBusy,
    supported,
    saving,
    recorder,
    duration,
    visualDuration,
    canCreate,
    selectSource,
    chooseVideoSound,
    chooseUpload,
    choosePreset,
    setClip,
    setSoundTrim,
    setCropView,
    updateSettings,
    create,
    cancel,
    reset,
    saveResult,
    saveNow,
    discardResult,
    clearError,
    clearNotice,
  }
}

export type StudioController = ReturnType<typeof useStudio>
