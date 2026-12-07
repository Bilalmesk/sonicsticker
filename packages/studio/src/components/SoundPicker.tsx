import { Check, ChevronDown, Link2, Mic, Pause, Play, Square, Upload, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '../lib/cn'
import { formatClock } from '../lib/format'
import { AUDIO_ACCEPT } from '../lib/media'
import { playSegment } from '../lib/audio-preview'
import { SOUND_PRESETS } from '../lib/presets'
import type { SoundAsset, SoundMode, SourceAsset } from '../types'
import { WaveformBars } from './Waveform'
import { TrimRange } from './TrimRange'
import { Segmented, Spinner } from './common'
import { usePreview } from '../hooks/usePreview'
import type { useRecorder } from '../hooks/useRecorder'

type Tab = 'video' | 'upload' | 'mic' | 'preset'

const MODE_LABEL: Record<SoundMode, string> = {
  video: 'From the clip',
  upload: 'Your file',
  mic: 'Your voice',
  preset: 'Built-in sound',
}

export function SoundPicker({
  source,
  sound,
  soundTrim,
  soundBusy,
  recorder,
  onPickVideo,
  onPickUpload,
  onPickPreset,
  onTrim,
  onError,
}: {
  source: SourceAsset | null
  sound: SoundAsset | null
  soundTrim: { start: number; end: number }
  soundBusy: boolean
  recorder: ReturnType<typeof useRecorder>
  onPickVideo: () => Promise<SoundAsset | null>
  onPickUpload: (file: File) => Promise<SoundAsset | null>
  onPickPreset: (id: string) => Promise<SoundAsset | null>
  onTrim: (trim: { start: number; end: number }) => void
  onError: (message: string) => void
}) {
  const [tab, setTab] = useState<Tab>('preset')
  const [showAll, setShowAll] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const uploadRef = useRef<HTMLInputElement>(null)
  const preview = usePreview()
  const duration = Math.max(0, soundTrim.end - soundTrim.start)

  useEffect(() => {
    if (sound) setTab(sound.mode)
    else if (source?.hasAudio) setTab('video')
  }, [sound, sound?.mode, source?.hasAudio])

  const announce = (message: string) => {
    setLocalError(message)
    onError(message)
  }

  const previewBlob = async (blob: Blob, start: number, length: number) => {
    try {
      await playSegment(blob, start, length)
    } catch {
      announce("I couldn't play that sound here, but it may still encode fine.")
    }
  }

  const pickPreset = async (id: string) => {
    setLocalError(null)
    const asset = await onPickPreset(id)
    if (asset) await previewBlob(asset.file, 0, Math.min(asset.duration, 2.6))
  }

  const pickUpload = async (file: File) => {
    setLocalError(null)
    const asset = await onPickUpload(file)
    if (asset) await previewBlob(asset.file, 0, Math.min(asset.duration, 2.6))
  }

  const startRecording = async () => {
    setLocalError(null)
    await recorder.start()
  }

  const stopRecording = () => {
    recorder.stop()
  }

  return (
    <div className="space-y-3">
      <Segmented<Tab>
        ariaLabel="Sound source"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'video', label: 'Clip audio', disabled: !source?.hasAudio },
          { value: 'upload', label: 'Upload' },
          { value: 'mic', label: 'Mic' },
          { value: 'preset', label: 'Sounds' },
        ]}
      />

      {tab === 'video' ? (
        <div className="border-2 border-line bg-surface-2/40 p-3">
          <p className="text-[0.8rem] text-muted">
            Use the sound recorded in the clip. The clip range in step 1 sets both the picture and the sound.
          </p>
          <button
            type="button"
            onClick={async () => {
              const asset = await onPickVideo()
              if (asset) await previewBlob(asset.file, 0, Math.min(asset.duration, 2.6))
            }}
            disabled={!source?.hasAudio || soundBusy}
            className="btn btn-sm mt-2.5"
          >
            {soundBusy ? <Spinner /> : <Volume2 className="h-3.5 w-3.5" />}
            {sound?.mode === 'video' ? 'Re-read clip audio' : 'Use clip audio'}
          </button>
          {!source?.hasAudio ? <p className="mt-2 text-[0.72rem] text-coral">This clip has no audio track.</p> : null}
        </div>
      ) : null}

      {tab === 'upload' ? (
        <div className="border-2 border-dashed border-ink/30 bg-surface-2/30 p-3">
            <input
            ref={uploadRef}
            type="file"
            accept={AUDIO_ACCEPT}
            className="sr-only"
            data-testid="sound-input"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void pickUpload(file)
              event.target.value = ''
            }}
          />
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-surface">
              <Upload className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[0.82rem] font-semibold">Bring your own sound</p>
              <p className="text-[0.7rem] text-muted">MP3, WAV, M4A, OGG, or a video to pull audio from.</p>
            </div>
            <button type="button" className="btn btn-sm shrink-0" onClick={() => uploadRef.current?.click()} disabled={soundBusy}>
              {soundBusy ? <Spinner /> : null}
              Choose
            </button>
          </div>
        </div>
      ) : null}

      {tab === 'mic' ? (
        <div className="border-2 border-line bg-surface-2/40 p-3">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink',
                recorder.state === 'recording' ? 'bg-coral text-[#21100a]' : 'bg-surface',
              )}
            >
              {recorder.state === 'recording' ? (
                <span className="record-dot block h-3 w-3 rounded-full bg-[#21100a]" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[0.82rem] font-semibold">
                {recorder.state === 'recording'
                  ? `Recording · ${formatClock(recorder.seconds, true)}`
                  : recorder.state === 'processing'
                    ? 'Warming up your voice note…'
                    : 'Say something ridiculous'}
              </p>
              <p className="text-[0.7rem] text-muted">
                {recorder.state === 'recording' ? 'Up to 30 seconds. Tap stop when the moment lands.' : 'Records on this device only.'}
              </p>
            </div>
            {recorder.state === 'recording' ? (
              <button type="button" className="btn btn-sm shrink-0 border-ink bg-coral" onClick={stopRecording}>
                <Square className="h-3 w-3 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-sm shrink-0"
                onClick={() => void startRecording()}
                disabled={recorder.state !== 'idle' || soundBusy}
              >
                {recorder.state === 'processing' || recorder.state === 'starting' ? <Spinner /> : <Mic className="h-3.5 w-3.5" />}
                Record
              </button>
            )}
          </div>
          {recorder.error ? <p className="mt-2 text-[0.72rem] text-coral">{recorder.error}</p> : null}
        </div>
      ) : null}

      {tab === 'preset' ? (
        <div>
          <div className={cn('grid grid-cols-2 gap-1.5', 'sm:grid-cols-3')}>
            {SOUND_PRESETS.slice(0, showAll ? SOUND_PRESETS.length : 6).map((preset) => {
            const selected = sound?.mode === 'preset' && sound.presetId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => void pickPreset(preset.id)}
                disabled={soundBusy}
                className={cn(
                  'group relative flex min-h-[4.4rem] flex-col justify-between overflow-hidden border-2 p-2 text-left transition',
                  selected
                    ? 'border-ink bg-lime text-lime-ink shadow-[3px_3px_0_0_var(--ink)]'
                    : 'border-line bg-surface hover:border-ink hover:-translate-y-0.5',
                )}
                aria-pressed={selected}
              >
                <span className="flex w-full items-start justify-between gap-1">
                  <span className="text-xl leading-none" aria-hidden="true">
                    {preset.emoji}
                  </span>
                  <span className="font-mono text-[0.56rem] uppercase tracking-wider opacity-55">
                    {formatClock(preset.duration, true)}
                  </span>
                </span>
                <span className="mt-1 block">
                  <span className="block font-display text-[0.78rem] font-semibold leading-tight">{preset.name}</span>
                  <span className="block text-[0.62rem] leading-tight opacity-60">{preset.hint}</span>
                </span>
                <span
                  className="absolute inset-x-0 bottom-0 h-[3px]"
                  style={{ background: preset.accent, opacity: selected ? 1 : 0.55 }}
                  aria-hidden="true"
                />
              </button>
            )
          })}
        </div>
          <div className="mt-1.5 flex justify-end">
            <button
              type="button"
              onClick={() => setShowAll((value) => !value)}
              className="inline-flex items-center gap-1 font-mono text-[0.58rem] uppercase tracking-[0.1em] text-muted underline decoration-dotted underline-offset-2 hover:text-ink"
            >
              {showAll ? 'Show fewer sounds' : 'Show all 12 sounds'}
              <ChevronDown className={cn('h-3 w-3 transition-transform', showAll && 'rotate-180')} />
            </button>
          </div>
        </div>
      ) : null}

      {localError ? <p className="text-[0.72rem] text-coral">{localError}</p> : null}

      {sound ? (
        <div className="overflow-hidden border-2 border-ink bg-stage text-stage-ink">
          <div className="flex items-center gap-2.5 px-3 py-2.5">
            <button
              type="button"
              onClick={() => void preview.toggle(sound.file, soundTrim.start, duration)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-stage-ink/40 bg-lime-ink text-lime transition hover:scale-105"
              aria-label={preview.playing ? 'Stop preview' : 'Play selected sound'}
            >
              {preview.playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[0.85rem] font-semibold text-white">{sound.name}</p>
              <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-white/50">
                {MODE_LABEL[sound.mode]} · {formatClock(duration, true)}
              </p>
            </div>
            {sound.mode === 'video' ? <Link2 className="h-3.5 w-3.5 text-white/40" aria-label="Linked to the clip range" /> : null}
          </div>
          <div className="px-2 pb-2">
            <WaveformBars
              peaks={sound.peaks}
              bars={72}
              color="var(--lime)"
              opacity={preview.playing ? 1 : 0.55}
              className={cn('h-6 px-1', preview.playing && 'is-playing')}
            />
          </div>
          {sound.mode === 'video' ? (
            <p className="border-t border-white/10 px-3 py-2 text-[0.68rem] text-white/45">
              Linked to the clip trim above. Move those handles to change what plays.
            </p>
          ) : (
            <div className="border-t border-white/10 p-3">
              <TrimRange
                label="Sound range"
                duration={sound.duration}
                value={soundTrim}
                onChange={onTrim}
                peaks={sound.peaks}
                maxWindow={30}
                accent="lime"
                tone="stage"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-3 border-2 border-dashed border-line px-3 py-3 text-muted">
          <Check className="h-4 w-4 opacity-30" aria-hidden="true" />
          <p className="text-[0.78rem]">Pick one of the options above. A sticker needs a sound.</p>
        </div>
      )}
    </div>
  )
}
