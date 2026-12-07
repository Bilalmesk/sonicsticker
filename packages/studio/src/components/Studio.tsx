import {
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  Library,
  LoaderCircle,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { playSegment, previewPlaying, stopPreview } from '../lib/audio-preview'
import { cn } from '../lib/cn'
import { downloadAudio, downloadBundle, downloadWebp } from '../lib/download'
import { formatBytes, formatClock, fileTitle } from '../lib/format'
import { sendErrorMessage } from '../lib/send-errors'
import { EMOJI_CHOICES, type ChatStatus, type Destination, type StudioProps } from '../types'
import { usePreview } from '../hooks/usePreview'
import { stageLabel, useStudio } from '../hooks/useStudio'
import { Dropzone } from './Dropzone'
import { LibraryPanel } from './LibraryPanel'
import { SendDialog } from './SendDialog'
import { SoundPicker } from './SoundPicker'
import { TrimRange } from './TrimRange'
import { WaveformBars } from './Waveform'
import { Banner, Logo, Segmented, Spinner, StepSection, WaveMark } from './common'
import { VISUAL_ACCEPT } from '../lib/media'

function statusView(status: ChatStatus | null, checking: boolean, hasAdapter: boolean): { label: string; tone: 'ok' | 'warn' | 'off' | 'idle' } {
  if (!hasAdapter) return { label: 'Preview only', tone: 'idle' }
  if (checking) return { label: 'Checking…', tone: 'idle' }
  if (!status) return { label: 'Not checked', tone: 'idle' }
  if (status.ready) return { label: status.chat ? `Connected · ${status.chat}` : 'WhatsApp connected', tone: 'ok' }
  switch (status.reason) {
    case 'extension-missing':
      return { label: 'Extension off', tone: 'off' }
    case 'no-tab':
      return { label: 'No WhatsApp tab', tone: 'warn' }
    case 'not-signed-in':
      return { label: 'Sign in to WhatsApp', tone: 'warn' }
    case 'content-missing':
      return { label: 'Reload WhatsApp', tone: 'warn' }
    case 'whatsapp-changed':
      return { label: 'Needs an update', tone: 'off' }
    default:
      return { label: 'WhatsApp offline', tone: 'warn' }
  }
}

function SourceMeta({ source }: { source: NonNullable<ReturnType<typeof useStudio>['source']> }) {
  const kind = source.kind === 'video' ? 'Video' : source.kind === 'animation' ? 'Animation' : 'Photo'
  return (
    <span className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-muted">
      {kind} · {source.width}×{source.height}
      {source.kind === 'video' ? ` · ${formatClock(source.duration, true)}` : source.duration ? ` · ${formatClock(source.duration, true)}` : ' · still'}
      {source.kind === 'video' ? (source.hasAudio ? ' · sound' : ' · silent') : ''}
    </span>
  )
}

export function Studio({ variant = 'web', adapter = null, onInstallExtension, initialView = 'create', themeToggle }: StudioProps) {
  const s = useStudio()
  const preview = usePreview()
  const [view, setView] = useState<'create' | 'library'>(initialView)
  const [status, setStatus] = useState<ChatStatus | null>(null)
  const [checking, setChecking] = useState(false)
  const [sendOpen, setSendOpen] = useState(false)
  const [localNotice, setLocalNotice] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const panel = variant === 'panel'

  const refreshStatus = useCallback(async () => {
    if (!adapter) {
      setStatus({ ready: false, reason: 'extension-missing' })
      return
    }
    setChecking(true)
    try {
      setStatus(await adapter.status())
    } catch {
      setStatus({ ready: false, reason: 'content-missing' })
    } finally {
      setChecking(false)
    }
  }, [adapter])

  useEffect(() => {
    void refreshStatus()
  }, [refreshStatus])

  useEffect(() => {
    const onFocus = () => void refreshStatus()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refreshStatus])

  useEffect(() => {
    if (s.source?.kind === 'video' && videoRef.current) {
      const video = videoRef.current
      video.currentTime = Math.min(s.clip.start, Math.max(0, s.source.duration - 0.05))
      void video.play().catch(() => undefined)
    }
  }, [s.clip.start, s.source?.duration, s.source?.kind, s.source?.url])

  useEffect(() => {
    return () => stopPreview()
  }, [])

  const duration = s.duration
  const overall = useMemo(() => {
    const p = Math.max(0, Math.min(1, s.progress))
    if (s.stage === 'sound') return 8 * p
    if (s.stage === 'reading') return 8 + 40 * p
    if (s.stage === 'sizing') return 48 + 17 * p
    if (s.stage === 'encoding') return 65 + 35 * p
    return 0
  }, [s.progress, s.stage])

  const install = () => {
    if (onInstallExtension) onInstallExtension()
    else document.getElementById('extension')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const toggleStageAudio = async () => {
    const blob = s.result?.audio ?? s.sound?.file
    if (!blob) return
    if (previewPlaying()) {
      stopPreview()
      videoRef.current?.pause()
      return
    }
    if (s.source?.kind === 'video' && videoRef.current && !s.result) {
      videoRef.current.currentTime = s.clip.start
      void videoRef.current.play().catch(() => undefined)
    }
    const start = s.result ? 0 : (s.soundTrim.start ?? 0)
    const length = s.result ? s.result.seconds : duration
    try {
      await playSegment(blob, start, Math.max(0.1, length))
    } catch {
      setLocalNotice("The browser couldn't play that preview here, but the sticker can still be made.")
    }
  }

  const onTimeUpdate = () => {
    const video = videoRef.current
    if (!video || s.source?.kind !== 'video' || !s.source) return
    const soundSeconds = s.result?.seconds ?? duration
    const limit = Math.min(s.clip.end, s.clip.start + Math.max(0.2, soundSeconds))
    if (video.currentTime < limit - 0.01) return
    if (s.settings.fit === 'loop' && duration > s.clip.end - s.clip.start) {
      video.currentTime = s.clip.start
    } else {
      video.pause()
      video.currentTime = Math.max(s.clip.start, limit - 0.04)
    }
  }

  const resetAll = () => {
    s.reset()
    setSendOpen(false)
    setLocalNotice(null)
  }

  const openSend = () => {
    if (!s.result) return
    setSendOpen(true)
  }

  const statusInfo = statusView(status, checking, Boolean(adapter))
  const extensionOff = !adapter || status?.reason === 'extension-missing'
  const resultTitle = s.settings.packName.trim() || (s.source ? fileTitle(s.source.file.name) : 'Sound sticker')

  return (
    <div
      data-variant={variant}
      className={cn(
        'relative flex min-h-0 flex-col overflow-hidden border-2 border-ink bg-paper text-ink shadow-[var(--shadow-hard)]',
        panel ? 'rounded-[20px]' : 'rounded-[30px]',
      )}
    >
      <header
        className={cn(
          'studio-head z-20 border-b-2 border-ink bg-surface',
          panel && 'sticky top-0',
        )}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {panel ? (
              <Logo compact />
            ) : (
              <>
                <WaveMark className="h-8 w-8" />
                <div className="min-w-0">
                  <p className="eyebrow leading-none">Sound sticker studio</p>
                  <p className="mt-0.5 truncate font-display text-[0.94rem] font-semibold leading-tight">Make it, hear it, send it.</p>
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <StatusPill
              label={statusInfo.label}
              tone={statusInfo.tone}
              checking={checking}
              onClick={() => void refreshStatus()}
            />
            {themeToggle ? (
              <button
                type="button"
                onClick={themeToggle.onToggle}
                className="icon-btn h-8 w-8 shrink-0"
                aria-label={themeToggle.theme === 'dark' ? 'Switch to the light theme' : 'Switch to the dark theme'}
                title={themeToggle.theme === 'dark' ? 'Light theme' : 'Dark theme'}
              >
                {themeToggle.theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
            ) : null}
            {s.source || s.result ? (
              <button type="button" onClick={resetAll} className="icon-btn h-8 w-8 shrink-0" aria-label="Start a new sticker" title="New sticker">
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>
        <div className={cn('flex items-center gap-2 px-4 pb-2.5', panel ? '' : 'max-w-[560px]')}>
          <div className="flex flex-1 border-2 border-ink bg-surface-2/60 p-0.5">
            <button
              type="button"
              onClick={() => setView('create')}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 px-3 py-1.5 text-[0.72rem] font-semibold transition',
                view === 'create' ? 'bg-ink text-paper' : 'text-muted hover:text-ink',
              )}
              aria-pressed={view === 'create'}
            >
              <Wand2 className="h-3.5 w-3.5" /> Create
            </button>
            <button
              type="button"
              onClick={() => setView('library')}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 px-3 py-1.5 text-[0.72rem] font-semibold transition',
                view === 'library' ? 'bg-ink text-paper' : 'text-muted hover:text-ink',
              )}
              aria-pressed={view === 'library'}
              data-testid="library-tab"
            >
              <Library className="h-3.5 w-3.5" /> Library
            </button>
          </div>
          {!panel ? (
            <span className="hidden items-center gap-1.5 font-mono text-[0.56rem] uppercase tracking-[0.1em] text-muted sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-lime" /> Local-first
            </span>
          ) : null}
        </div>
      </header>

      {view === 'library' ? (
        <LibraryPanel
          adapter={adapter}
          settings={s.settings}
          onSettingsChange={s.updateSettings}
          onClose={() => setView('create')}
        />
      ) : s.result && !s.busy ? (
        <div className="grid gap-0 studio-grid lg:grid-cols-[1.02fr_0.98fr]" data-testid="result-panel">
          <section className="studio-stage relative flex min-h-[420px] flex-col border-b-2 border-ink bg-stage text-stage-ink lg:border-b-0 lg:border-r-2">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-white/55">
                <span className="h-1.5 w-1.5 rounded-full bg-lime" /> Result
              </span>
              <span className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-white/40">
                {s.result.side}px · {formatBytes(s.result.webp.size)}
              </span>
            </div>
            <div className="flex flex-1 items-center justify-center p-5 sm:p-7">
              <div className="relative w-full max-w-[420px]">
                <div
                  className="checker relative aspect-square overflow-hidden border-[2.5px] border-ink shadow-[10px_10px_0_0_#000]"
                  style={{ borderRadius: 26, transform: 'rotate(-1.4deg)' }}
                >
                  {s.resultUrl ? <img src={s.resultUrl} alt="Your finished sound sticker" className="h-full w-full object-contain" /> : null}
                  <button
                    type="button"
                    onClick={() => void toggleStageAudio()}
                    className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink bg-lime text-lime-ink shadow-[4px_4px_0_0_#000] transition hover:scale-105"
                    aria-label={preview.playing ? 'Stop the sound' : 'Play the sticker sound'}
                  >
                    {preview.playing ? <Pause className="h-6 w-6 fill-current" /> : <Play className="ml-1 h-6 w-6 fill-current" />}
                  </button>
                </div>
                <div className="sticker-float absolute -right-2 -top-3 rotate-6 border-2 border-ink bg-paper px-2 py-1 font-mono text-[0.55rem] uppercase tracking-[0.1em] text-ink shadow-[2px_2px_0_0_#000]" style={{ ['--rotate' as string]: '6deg' }}>
                  tap to hear
                </div>
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <Volume2 className="h-3.5 w-3.5 shrink-0 text-lime" />
                    <p className="truncate font-mono text-[0.6rem] uppercase tracking-[0.1em] text-white/50">
                      {formatClock(s.result.seconds, true)} · {formatBytes(s.result.audio.size)} sound
                    </p>
                  </div>
                  <WaveformBars peaks={s.sound?.peaks ?? []} bars={40} color="var(--lime)" opacity={preview.playing ? 1 : 0.5} className="w-24" />
                </div>
              </div>
            </div>
            <div className="border-t border-white/10 px-4 py-2.5">
              <p className="font-mono text-[0.56rem] uppercase tracking-[0.12em] text-white/35">
                {s.result.frames} frames · {s.result.fps || 'still'} fps · WebP + Opus
              </p>
            </div>
          </section>

          <section className="studio-main flex flex-col p-4 sm:p-5">
            <div className="flex-1">
              {s.error ? (
                <div className="mb-3">
                  <Banner tone="error" onClose={s.clearError}>
                    {s.error}
                  </Banner>
                </div>
              ) : null}
              {localNotice ? (
                <div className="mb-3">
                  <Banner tone="notice" onClose={() => setLocalNotice(null)}>
                    {localNotice}
                  </Banner>
                </div>
              ) : null}
              <p className="eyebrow">Ready when you are</p>
              <h2 className="mt-1 font-display text-[clamp(1.8rem,3.2vw,2.5rem)] font-semibold leading-[0.95] tracking-[-0.045em]">
                It’s got
                <br />
                a voice.
              </h2>
              <p className="mt-2 max-w-[38ch] text-[0.82rem] leading-relaxed text-muted">
                {resultTitle} · {formatClock(s.result.seconds, true)} · {s.result.side}×{s.result.side}. The sound is a separate Opus track
                wrapped into the sticker message, just like WhatsApp’s own.
              </p>

              <div className="mt-4 grid grid-cols-3 gap-1.5">
                {[
                  { label: 'Sticker', value: formatBytes(s.result.webp.size) },
                  { label: 'Sound', value: formatBytes(s.result.audio.size) },
                  { label: 'Length', value: formatClock(s.result.seconds, true) },
                ].map((stat) => (
                  <div key={stat.label} className="border-2 border-line bg-surface-2/40 px-2 py-1.5">
                    <p className="font-mono text-[0.52rem] uppercase tracking-[0.12em] text-muted">{stat.label}</p>
                    <p className="mt-0.5 font-display text-sm font-semibold tabular-nums">{stat.value}</p>
                  </div>
                ))}
              </div>

              <button type="button" onClick={openSend} className="btn btn-primary mt-4 w-full" data-testid="send-sticker">
                <Send className="h-4 w-4" /> Send to WhatsApp
              </button>
              {extensionOff ? (
                <p className="mt-2 text-center text-[0.68rem] leading-snug text-muted">
                  Sending needs the free extension.{' '}
                  <button type="button" onClick={install} className="underline decoration-dotted hover:text-ink">
                    How to install it
                  </button>
                </p>
              ) : (
                <p className="mt-2 text-center font-mono text-[0.58rem] uppercase tracking-[0.1em] text-muted">
                  {status?.chat ? `Open chat · ${status.chat}` : 'Goes to the open WhatsApp chat'}
                </p>
              )}

              <div className="mt-4 space-y-1.5">
                <button type="button" onClick={() => void downloadBundle(s.result!, s.settings)} className="btn w-full justify-between">
                  <span className="inline-flex items-center gap-2">
                    <Download className="h-4 w-4" /> Download the pair
                  </span>
                  <span className="font-mono text-[0.58rem] uppercase tracking-wider opacity-50">.zip</span>
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={() => downloadWebp(s.result!, s.settings)} className="btn btn-sm">
                    .webp
                  </button>
                  <button type="button" onClick={() => downloadAudio(s.result!, s.settings)} className="btn btn-sm">
                    .ogg sound
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2 border-2 border-line bg-surface-2/30 p-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="text-[0.72rem] leading-snug text-muted">
                  {s.settings.autosave ? 'Saved to your local library.' : 'Autosave is off.'}
                  {!s.settings.autosave ? (
                    <button type="button" onClick={() => void s.saveNow()} disabled={s.saving} className="ml-1 font-semibold text-ink underline decoration-dotted">
                      Save it now
                    </button>
                  ) : null}{' '}
                  The library lives in this browser only.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-2 border-t-2 border-line pt-3">
              <button type="button" onClick={s.discardResult} className="inline-flex items-center gap-1.5 text-[0.76rem] font-semibold text-muted hover:text-ink">
                <RotateCcw className="h-3.5 w-3.5" /> Edit sticker
              </button>
              <button type="button" onClick={resetAll} className="inline-flex items-center gap-1.5 text-[0.76rem] font-semibold text-muted hover:text-ink">
                <Plus className="h-3.5 w-3.5" /> Start over
              </button>
            </div>
            <p className="mt-2 text-[0.62rem] leading-snug text-muted">
              Unofficial tool. The recipient needs a WhatsApp version that plays sound stickers; otherwise they see the animation only.
            </p>
          </section>
        </div>
      ) : (
        <div className="studio-grid grid lg:h-[clamp(700px,calc(100dvh-6rem),840px)] lg:grid-cols-[1.02fr_0.98fr]">
          <section className="studio-stage relative flex min-h-[500px] flex-col border-b-2 border-ink bg-stage text-stage-ink lg:h-full lg:border-b-0 lg:border-r-2">
            <div className="pointer-events-none absolute inset-x-4 bottom-14 z-0 flex h-48 items-end gap-1.5 opacity-[0.055]" aria-hidden="true">
              {Array.from({ length: 54 }, (_, index) => (
                <span
                  key={index}
                  className="flex-1 rounded-full bg-white"
                  style={{ height: `${12 + Math.abs(Math.sin(index * 0.71) * Math.cos(index * 0.19)) * 88}%` }}
                />
              ))}
            </div>
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-white/55">
                <span className="h-1.5 w-1.5 rounded-full bg-lime" /> Stage
              </span>
              <div className="flex items-center gap-1.5">
                {s.source ? (
                  <span className="border border-white/15 px-1.5 py-0.5 font-mono text-[0.55rem] uppercase tracking-wider text-white/55">
                    {s.source.kind === 'video' ? 'Video' : s.source.kind === 'animation' ? 'Animation' : 'Photo'}
                  </span>
                ) : null}
                {duration ? (
                  <span className="border border-white/15 px-1.5 py-0.5 font-mono text-[0.55rem] uppercase tracking-wider text-white/55">
                    {formatClock(duration, true)}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="relative z-10 flex flex-1 flex-col justify-center p-4 sm:p-5">
              <div className="mx-auto w-full max-w-[430px]">
                {s.source ? (
                  <div className="relative">
                    <div className="checker relative aspect-square overflow-hidden border-2 border-white/20">
                      {s.source.kind === 'video' ? (
                        <video
                          ref={videoRef}
                          src={s.source.url}
                          muted
                          playsInline
                          autoPlay
                          onTimeUpdate={onTimeUpdate}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img src={s.source.url} alt="The picture for your sticker" className="h-full w-full object-cover" />
                      )}
                      <div className="pointer-events-none absolute inset-0 border-[10px] border-stage/0 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]" />
                      <span className="absolute left-2 top-2 border border-ink bg-paper/90 px-1.5 py-0.5 font-mono text-[0.52rem] uppercase tracking-wider text-ink">
                        {s.source.width}×{s.source.height}
                      </span>
                      <span className="absolute right-2 top-2 border border-ink bg-paper/90 px-1.5 py-0.5 font-mono text-[0.52rem] uppercase tracking-wider text-ink">
                        {s.source.kind === 'video' ? '1:1 crop' : 'sticker'}
                      </span>
                    </div>
                    {s.sound ? (
                      <button
                        type="button"
                        onClick={() => void toggleStageAudio()}
                        className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink bg-lime text-lime-ink shadow-[4px_4px_0_0_#000] transition hover:scale-105"
                        aria-label={preview.playing ? 'Stop the preview' : 'Play the preview with sound'}
                      >
                        {preview.playing ? <Pause className="h-6 w-6 fill-current" /> : <Play className="ml-1 h-6 w-6 fill-current" />}
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <div className="flex aspect-square items-center justify-center border-2 border-white/15 p-2">
                    <Dropzone
                      compact
                      onStage
                      onFile={(file) => void s.selectSource(file)}
                      accept={VISUAL_ACCEPT}
                      busy={s.sourceBusy}
                      title="Drop a clip, GIF or photo"
                      hint="MP4, WebM, MOV, GIF, PNG, JPG or WebP"
                    />
                  </div>
                )}

                {s.source?.kind === 'video' ? (
                  <div className="mt-4 border border-white/10 bg-white/[0.03] p-2.5">
                    <TrimRange
                      label="Clip range"
                      duration={s.source.duration}
                      value={s.clip}
                      onChange={s.setClip}
                      peaks={s.sound?.mode === 'video' ? s.sound.peaks : undefined}
                      maxWindow={30}
                      tone="stage"
                    />
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <p className="text-[0.6rem] leading-snug text-white/40">
                        {s.sound?.mode === 'video'
                          ? 'Picture and sound move together.'
                          : 'Picture only. The sticker lasts as long as the sound.'}
                      </p>
                      {s.settings.fit === 'loop' ? (
                        <span className="shrink-0 font-mono text-[0.52rem] uppercase tracking-wider text-white/30">loops to fill</span>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                <div className="mt-3 flex items-center gap-2 border border-white/10 bg-white/[0.03] px-2.5 py-2">
                  {s.sound ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void toggleStageAudio()}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 bg-paper text-ink transition hover:bg-lime"
                        aria-label={preview.playing ? 'Stop sound preview' : 'Play sound preview'}
                      >
                        {preview.playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-[0.78rem] font-semibold text-white">{s.sound.name}</p>
                        <p className="font-mono text-[0.52rem] uppercase tracking-[0.12em] text-white/40">
                          {s.sound.mode === 'video' ? 'From the clip' : s.sound.mode === 'mic' ? 'Your voice' : s.sound.mode === 'preset' ? 'Built-in sound' : 'Your file'} ·{' '}
                          {formatClock(duration, true)}
                        </p>
                      </div>
                      <WaveformBars peaks={s.sound.peaks} bars={30} color="var(--lime)" opacity={preview.playing ? 1 : 0.45} className="hidden w-20 sm:flex" />
                    </>
                  ) : (
                    <p className="py-1 text-[0.7rem] text-white/40">No sound yet. Pick one on the right.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5">
              <p className="font-mono text-[0.55rem] uppercase tracking-[0.12em] text-white/30">Everything stays on this device</p>
              <span className="font-mono text-[0.55rem] uppercase tracking-[0.12em] text-white/30">≤ 500 KB</span>
            </div>

            {s.busy ? (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-stage/85 px-6 text-center backdrop-blur-sm">
                <div className="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-white/15">
                  <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-lime" />
                  <span className="font-display text-lg font-semibold text-white">{Math.round(overall)}%</span>
                </div>
                <p className="mt-4 font-display text-lg font-semibold text-white">{stageLabel(s.stage)}…</p>
                <p className="mt-1 text-[0.72rem] text-white/45">Keep this tab open. A short clip takes a few seconds.</p>
                <button type="button" onClick={s.cancel} className="btn btn-sm mt-4">
                  Cancel
                </button>
              </div>
            ) : null}
          </section>

          <section className="studio-main flex flex-col lg:h-full lg:overflow-hidden">
            <div className="flex-1 p-4 sm:p-5 lg:overflow-y-auto">
            {!s.supported ? (
              <div className="mb-3">
                <Banner tone="error">
                  This browser is missing WebCodecs. Use a recent Chrome, Edge, Brave or other Chromium browser to make stickers.
                </Banner>
              </div>
            ) : null}
            {s.error ? (
              <div className="mb-3">
                <Banner tone="error" onClose={s.clearError}>
                  {s.error}
                </Banner>
              </div>
            ) : null}
            {s.notice ? (
              <div className="mb-3">
                <Banner tone="notice" onClose={s.clearNotice}>
                  {s.notice}
                </Banner>
              </div>
            ) : null}
            {localNotice ? (
              <div className="mb-3">
                <Banner tone="notice" onClose={() => setLocalNotice(null)}>
                  {localNotice}
                </Banner>
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="eyebrow">The recipe</p>
                <h2 className="studio-title mt-0.5 font-display text-[1.55rem] font-semibold leading-none tracking-[-0.04em]">
                  Three moves. One sticker.
                </h2>
              </div>
              <span className="hidden items-center gap-1 border-2 border-line px-2 py-1 font-mono text-[0.55rem] uppercase tracking-wider text-muted sm:flex">
                <Volume2 className="h-3 w-3" /> sound on
              </span>
            </div>

            <div className="mt-2">
              <StepSection step={1} title="The picture" hint="A clip, a GIF or a still. It gets cropped square." complete={Boolean(s.source)} last={false}>
                <input
                  ref={fileRef}
                  type="file"
                  accept={VISUAL_ACCEPT}
                  className="sr-only"
                  data-testid="source-input"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) void s.selectSource(file)
                    event.target.value = ''
                  }}
                />
                {s.source ? (
                  <div className="flex items-center gap-2.5 border-2 border-line bg-surface-2/40 p-2">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-ink bg-surface">
                      {s.source.kind === 'video' ? <Film className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[0.82rem] font-semibold leading-tight">{s.source.file.name}</p>
                      <SourceMeta source={s.source} />
                    </div>
                    <button type="button" onClick={() => fileRef.current?.click()} className="icon-btn h-7 w-7 shrink-0 border-[1.5px]" aria-label="Replace file">
                      <RefreshCw className="h-3 w-3" />
                    </button>
                    <button type="button" onClick={resetAll} className="icon-btn h-7 w-7 shrink-0 border-[1.5px] hover:bg-coral" aria-label="Remove file">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 border-2 border-dashed border-line bg-surface-2/25 p-3">
                    <div>
                      <p className="text-[0.78rem] font-semibold">Drop something on the stage</p>
                      <p className="text-[0.68rem] text-muted">or choose a file from this device.</p>
                    </div>
                    <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-sm shrink-0" disabled={s.sourceBusy}>
                      {s.sourceBusy ? <Spinner /> : <Plus className="h-3 w-3" />}
                      Choose
                    </button>
                  </div>
                )}
              </StepSection>

              <StepSection step={2} title="The sound" hint="Keep the clip’s audio, bring a file, record, or use the pack." complete={Boolean(s.sound)}>
                <SoundPicker
                  source={s.source}
                  sound={s.sound}
                  soundTrim={s.soundTrim}
                  soundBusy={s.soundBusy}
                  recorder={s.recorder}
                  onPickVideo={s.chooseVideoSound}
                  onPickUpload={s.chooseUpload}
                  onPickPreset={s.choosePreset}
                  onTrim={s.setSoundTrim}
                  onError={() => undefined}
                />
              </StepSection>

              <StepSection step={3} title="The look" hint="Metadata shows under the sticker in WhatsApp." complete={Boolean(s.source && s.sound)}>
                <div className="grid grid-cols-2 gap-2">
                  <label className="min-w-0">
                    <span className="field-label">Pack</span>
                    <input
                      value={s.settings.packName}
                      onChange={(event) => s.updateSettings({ packName: event.target.value.slice(0, 120) })}
                      placeholder="e.g. Reactions"
                      className="field"
                      maxLength={120}
                    />
                  </label>
                  <label className="min-w-0">
                    <span className="field-label">Author</span>
                    <input
                      value={s.settings.publisher}
                      onChange={(event) => s.updateSettings({ publisher: event.target.value.slice(0, 120) })}
                      placeholder="Your name"
                      className="field"
                      maxLength={120}
                    />
                  </label>
                </div>
                <div className="mt-2">
                  <span className="field-label">Sticker emoji</span>
                  <div className="flex flex-wrap gap-1">
                    {EMOJI_CHOICES.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => s.updateSettings({ emoji })}
                        className={cn(
                          'flex h-7 w-7 items-center justify-center border-2 text-[0.85rem] transition',
                          s.settings.emoji === emoji ? 'border-ink bg-lime' : 'border-line bg-surface hover:border-ink',
                        )}
                        aria-pressed={s.settings.emoji === emoji}
                        aria-label={`Use ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <span className="field-label">Crop</span>
                    <Segmented
                      ariaLabel="Crop mode"
                      value={s.settings.shape}
                      onChange={(shape) => s.updateSettings({ shape })}
                      options={[
                        { value: 'cover', label: 'Fill' },
                        { value: 'contain', label: 'Fit' },
                      ]}
                    />
                  </div>
                  <div>
                    <span className="field-label">Short picture</span>
                    <Segmented
                      ariaLabel="How a short picture fills the sound"
                      value={s.settings.fit}
                      onChange={(fit) => s.updateSettings({ fit })}
                      options={[
                        { value: 'loop', label: 'Loop' },
                        { value: 'freeze', label: 'Freeze' },
                      ]}
                    />
                  </div>
                </div>
                <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[0.72rem] text-muted">
                  <input
                    type="checkbox"
                    checked={s.settings.autosave}
                    onChange={(event) => s.updateSettings({ autosave: event.target.checked })}
                    className="h-4 w-4 accent-[var(--ink)]"
                  />
                  Keep every sticker in the local library
                </label>
              </StepSection>
            </div>
            </div>

            <div className="border-t-2 border-line bg-paper p-4 shadow-[0_-14px_24px_-20px_rgba(11,13,12,0.55)] sm:p-5">
              {s.busy ? (
                <div className="border-2 border-ink bg-surface p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-2 font-display text-[0.82rem] font-semibold">
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> {stageLabel(s.stage)}…
                    </p>
                    <span className="font-mono text-[0.62rem] tabular-nums text-muted">{Math.round(overall)}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden border border-ink bg-surface-2">
                    <div className="h-full bg-lime transition-[width] duration-300" style={{ width: `${overall}%` }} />
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <p className="text-[0.65rem] text-muted">On-device encoding. Keep the tab open.</p>
                    <button type="button" onClick={s.cancel} className="text-[0.68rem] font-semibold underline decoration-dotted hover:text-coral">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-2 flex flex-wrap items-center gap-1.5">
                    <span className="chip">
                      <Volume2 className="h-3 w-3" /> {formatClock(duration, true)}
                    </span>
                    <span className="chip">1:1 · 512 px</span>
                    <span className="chip">≤ 500 KB</span>
                    {s.source?.kind === 'video' && s.sound?.mode !== 'video' ? <span className="chip chip-coral">sound overrides clip</span> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => void s.create()}
                    disabled={!s.canCreate}
                    className="btn btn-primary w-full"
                    data-testid="create-sticker"
                  >
                    <Sparkles className="h-4 w-4" />
                    {s.canCreate ? `Create ${formatClock(duration, true)} sticker` : 'Add a picture and a sound'}
                  </button>
                  <p className="mt-2 text-center text-[0.64rem] leading-snug text-muted">
                    {s.sound?.mode === 'video'
                      ? 'The clip’s own audio is used. Trim it on the stage.'
                      : 'The sound is encoded as Opus and packed with the animated WebP.'}
                  </p>
                </>
              )}
            </div>
          </section>
        </div>
      )}

      <SendDialog
        open={sendOpen}
        sticker={s.result}
        title={resultTitle}
        adapter={adapter}
        destination={s.settings.destination}
        onDestination={(destination: Destination) => s.updateSettings({ destination })}
        onClose={() => setSendOpen(false)}
        onInstallExtension={install}
      />
    </div>
  )
}

function StatusPill({
  label,
  tone,
  checking,
  onClick,
}: {
  label: string
  tone: 'ok' | 'warn' | 'off' | 'idle'
  checking: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Check the WhatsApp Web connection"
      className={cn(
        'inline-flex min-w-0 max-w-[10.5rem] items-center gap-1.5 border border-line bg-surface px-2 py-1 font-mono text-[0.55rem] uppercase tracking-[0.08em] text-muted transition hover:border-ink hover:text-ink',
        tone === 'ok' && 'border-ink/20',
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          tone === 'ok' && 'bg-[#39b86b]',
          tone === 'warn' && 'bg-coral',
          tone === 'off' && 'bg-muted/50',
          tone === 'idle' && 'bg-muted/50',
        )}
        aria-hidden="true"
      />
      <span className="truncate">{label}</span>
      {checking ? <LoaderCircle className="h-3 w-3 shrink-0 animate-spin" /> : <RefreshCw className="h-2.5 w-2.5 shrink-0 opacity-40" />}
    </button>
  )
}
