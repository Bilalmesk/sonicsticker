import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Globe,
  Image as ImageIcon,
  Moon,
  Pause,
  Play,
  Send,
  Sparkles,
  Sun,
  Volume2,
  Wand2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  SOUND_PRESETS,
  Studio,
  formatClock,
  getPreset,
  renderPreset,
  usePreview,
  type WhatsAppAdapter,
} from '@sonicsticker/studio'
import { createWebAdapter } from './lib/adapter'
import { createPhoneBotBridge } from './lib/phone-bot'
import { useTheme } from './lib/theme'

const REPO = 'https://github.com/Bilalmesk/sonicsticker'
const RELEASES = `${REPO}/releases/latest`

const adapter: WhatsAppAdapter = createWebAdapter()
const phoneBot = createPhoneBotBridge()

function GithubGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.17c-3.2.7-3.87-1.37-3.87-1.37-.52-1.32-1.27-1.67-1.27-1.67-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.75 2.68 1.25 3.33.95.1-.74.4-1.25.72-1.54-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.24 2.76.12 3.05.74.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.39-5.25 5.68.41.35.77 1.05.77 2.12v3.14c0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  )
}

function scrollTo(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function Nav({ theme, toggleTheme }: { theme: 'light' | 'dark'; toggleTheme: () => void }) {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-paper/90 backdrop-blur-md">
      <div className="shell flex h-16 items-center justify-between gap-3">
        <a href="#top" className="flex items-center gap-2.5" aria-label="SonicSticker home">
          <span className="flex h-9 w-9 items-center justify-center rounded-[12px] border-2 border-ink bg-ink">
            <svg viewBox="0 0 48 48" className="h-6 w-6" aria-hidden="true">
              <path
                d="M9.5 25.2h4.1l2.6-8.8 4.9 17.9 4.4-22 4.6 15.4 2.4-2.5h6"
                fill="none"
                stroke="var(--lime)"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3"
              />
            </svg>
          </span>
          <span className="font-display text-[1.05rem] font-semibold tracking-[-0.055em]">
            sonic<span className="text-muted">sticker</span>
          </span>
        </a>

        <nav className="hidden items-center gap-5 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-muted md:flex">
          <a href="#studio" className="transition hover:text-ink">
            Studio
          </a>
          <a href="#how" className="transition hover:text-ink">
            How it works
          </a>
          <a href="#sounds" className="transition hover:text-ink">
            Sounds
          </a>
          <a href="#extension" className="transition hover:text-ink">
            Extension
          </a>
        </nav>

        <div className="flex items-center gap-1.5">
          <a
            href={REPO}
            target="_blank"
            rel="noreferrer"
            className="icon-btn h-9 w-9"
            aria-label="SonicSticker on GitHub"
            title="GitHub"
          >
            <GithubGlyph className="h-4 w-4" />
          </a>
          <button type="button" onClick={toggleTheme} className="icon-btn h-9 w-9" aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <a href="#studio" className="btn btn-primary btn-sm hidden sm:inline-flex">
            Open studio <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </header>
  )
}

function HeroSticker() {
  const preview = usePreview()

  const toggle = async () => {
    if (preview.playing) {
      preview.stop()
      return
    }
    const preset = getPreset('airhorn')
    if (!preset) return
    const blob = await renderPreset('airhorn')
    await preview.play(blob, 0, preset.duration)
  }

  return (
    <div className="relative mx-auto w-[min(84vw,420px)] lg:mr-2">
      <div className="absolute -left-12 top-32 z-30 hidden w-[188px] -rotate-6 border-2 border-ink bg-surface px-3.5 py-3 shadow-[4px_4px_0_0_var(--ink)] sm:block">
        <p className="text-[0.8rem] font-medium leading-snug">wait, it plays sound?</p>
        <div className="mt-2 flex items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-coral text-[0.55rem] font-bold">R</span>
          <span className="font-mono text-[0.52rem] uppercase tracking-wider text-muted">the group chat · now</span>
        </div>
      </div>

      <div className="absolute -right-3 -bottom-10 z-20 hidden w-[140px] rotate-[7deg] rounded-[24px] border-2 border-ink bg-coral p-2.5 shadow-[6px_6px_0_0_var(--ink)] sm:block">
        <div className="flex aspect-square items-center justify-center rounded-[16px] border-2 border-ink bg-[#ffd0c2] text-5xl">😂</div>
        <div className="mt-2 flex items-center justify-between">
          <span className="font-display text-sm font-semibold">LOL</span>
          <span className="font-mono text-[0.5rem] uppercase tracking-wider opacity-70">0:00.8</span>
        </div>
      </div>

      <div className="hero-sticker-wrap relative z-10">
        <div className="sticker-card relative -rotate-2 bg-lime p-3.5 sm:p-4">
          <div className="flex items-center justify-between">
            <span className="chip bg-paper text-[0.58rem]">sound sticker</span>
            <span className="font-mono text-[0.62rem] tabular-nums tracking-wider">0:01.4</span>
          </div>

          <div className="relative my-3 flex aspect-square items-center justify-center overflow-hidden rounded-[20px] border-2 border-ink bg-[#efffc0]">
            <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle, #0b0d0c 1px, transparent 1px)', backgroundSize: '14px 14px' }} />
            <span className="relative select-none text-[8rem] leading-none drop-shadow-[4px_4px_0_rgba(11,13,12,0.18)] sm:text-[9rem]" aria-hidden="true">
              🎤
            </span>
            <span className="absolute bottom-2 left-2 border border-ink bg-paper px-1.5 py-0.5 font-mono text-[0.5rem] uppercase tracking-[0.12em]">tap to hear</span>
            <span className="absolute bottom-2 right-2 flex items-center gap-1 border border-ink bg-ink px-1.5 py-0.5 font-mono text-[0.5rem] uppercase tracking-[0.12em] text-lime">
              <Volume2 className="h-2.5 w-2.5" /> on
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void toggle()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-paper text-ink shadow-[2px_2px_0_0_var(--ink)] transition hover:scale-105 active:translate-y-0.5"
              aria-label={preview.playing ? 'Stop the demo sound' : 'Play the demo sound'}
            >
              {preview.playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
            </button>
            <div className={preview.playing ? 'is-playing flex h-9 flex-1 items-center gap-[3px]' : 'flex h-9 flex-1 items-center gap-[3px]'} aria-hidden="true">
              {Array.from({ length: 24 }, (_, index) => (
                <span
                  key={index}
                  className="wave-bar flex-1 bg-ink/75"
                  style={{
                    height: `${9 + ((index * 7) % 24)}px`,
                    ['--delay' as string]: `${index * 55}ms`,
                  }}
                />
              ))}
            </div>
            <span className="font-mono text-[0.55rem] uppercase tracking-wider text-ink/55">play it</span>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-3 left-6 z-20 rotate-[-4deg] border-2 border-ink bg-lime px-2.5 py-1 font-mono text-[0.55rem] uppercase tracking-[0.12em] text-lime-ink shadow-[2px_2px_0_0_var(--ink)]">
        zero servers
      </div>
    </div>
  )
}

function Hero() {
  return (
    <section id="top" className="noise relative overflow-hidden border-b-2 border-ink">
      <div className="pointer-events-none absolute inset-0 opacity-[0.45]" aria-hidden="true">
        <div className="absolute -left-24 top-24 h-72 w-72 rounded-full border-2 border-dashed border-ink/15" />
        <div className="absolute right-[6%] top-16 hidden h-24 w-24 rotate-12 border-2 border-ink/10 lg:block" />
        <svg className="absolute bottom-10 left-[44%] hidden h-12 w-40 text-ink/10 lg:block" viewBox="0 0 160 48" fill="none">
          <path d="M0 24h16l8-18 14 36 12-30 10 18 12-24 10 30 14-20 12 12h52" stroke="currentColor" strokeWidth="2" />
        </svg>
      </div>

      <div className="shell relative grid items-center gap-12 py-14 lg:grid-cols-[1.06fr_0.94fr] lg:gap-4 lg:py-20">
        <div className="fade-up">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip chip-lime">
              <span className="h-1.5 w-1.5 rounded-full bg-lime-ink" /> WhatsApp sound stickers
            </span>
            <span className="eyebrow">free · local-first · open source</span>
          </div>

          <h1 className="mt-5 font-display text-[clamp(3.6rem,8.6vw,7.4rem)] font-semibold leading-[0.86] tracking-[-0.07em]">
            <span className="block">Stickers</span>
            <span className="block">that make</span>
            <span className="relative mt-1 block w-fit">
              <span className="relative z-10">noise.</span>
              <span className="hero-underline -z-0" aria-hidden="true" />
            </span>
          </h1>

          <p className="mt-7 max-w-[49ch] text-[0.98rem] leading-relaxed text-muted sm:text-[1.04rem]">
            Turn a clip, a GIF or a photo into a WhatsApp sticker with a voice. Keep the clip’s own audio, upload a sound,
            record your mic, or borrow one of ours. Trim it, hear it, send it — all in the browser.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <a href="#studio" className="btn btn-primary btn-lg">
              <Wand2 className="h-4 w-4" /> Make a sticker
            </a>
            <a href="#extension" className="btn btn-lg">
              <Globe className="h-4 w-4" /> Add to Chrome
            </a>
          </div>

          <ul className="mt-7 grid max-w-[520px] grid-cols-2 gap-x-4 gap-y-2.5 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-muted sm:flex sm:flex-wrap sm:gap-x-5">
            {['No account', 'No uploads', 'No watermark', 'Up to 30 seconds'].map((label) => (
              <li key={label} className="inline-flex items-center gap-1.5">
                <Check className="h-3 w-3 text-ink" strokeWidth={3} /> {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="fade-up pb-6 [animation-delay:120ms]">
          <HeroSticker />
        </div>
      </div>
    </section>
  )
}

function Ticker() {
  const items = ['Trim it', 'Hear it', 'Send it', 'Sound on', 'No servers', 'Skip the download', 'Stay in the chat']
  const row = [...items, ...items, ...items]
  return (
    <div className="overflow-hidden border-b-2 border-ink bg-ink py-2.5 text-lime">
      <div className="ticker-track">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 items-center gap-5 pr-5" aria-hidden={copy === 1}>
            {row.map((item, index) => (
              <span key={`${copy}-${index}`} className="inline-flex items-center gap-5 font-mono text-[0.66rem] uppercase tracking-[0.18em]">
                {item}
                <span className="text-lime/40">✶</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function StudioSection() {
  return (
    <section id="studio" className="scroll-mt-20 border-b-2 border-ink bg-paper py-14 sm:py-20">
      <div className="shell">
        <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">The studio</p>
            <h2 className="mt-2 max-w-[18ch] font-display text-[clamp(2.2rem,5vw,4rem)] font-semibold leading-[0.94] tracking-[-0.05em]">
              Make it here.
              <br />
              Send it there.
            </h2>
          </div>
          <div className="max-w-[36ch] sm:text-right">
            <p className="text-[0.86rem] leading-relaxed text-muted">
              The whole tool is below — not a demo. Drop a file, pick a noise, and send the finished sticker to your open
              WhatsApp Web chat.
            </p>
            <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-lime" /> Chrome, Edge or Brave · desktop
            </p>
          </div>
        </div>

        <Studio adapter={adapter} phoneBot={phoneBot} onInstallExtension={() => scrollTo('extension')} />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-2 border-line bg-surface/60 px-3.5 py-2.5">
          <p className="font-mono text-[0.58rem] uppercase tracking-[0.1em] text-muted">
            <span className="text-ink">Private by default.</span> Encoding happens on this device. Only the finished sticker goes to WhatsApp, when you press send.
          </p>
          <button type="button" onClick={() => scrollTo('extension')} className="inline-flex items-center gap-1.5 text-[0.7rem] font-semibold underline decoration-dotted hover:text-ink">
            How sending works <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  const steps = [
    {
      icon: ImageIcon,
      title: 'Feed the stage',
      body: 'Drop a video clip, a GIF or a still photo. Everything is cropped square, with a live preview.',
      note: 'MP4 · WebM · MOV · GIF · PNG · JPG',
      accent: 'bg-mint',
    },
    {
      icon: Volume2,
      title: 'Choose the noise',
      body: 'Keep the clip’s audio, upload a file, record your mic, or use one of the twelve built-in sounds.',
      note: 'clip · file · mic · pack',
      accent: 'bg-violet',
    },
    {
      icon: Send,
      title: 'Send it home',
      body: 'Create the sticker, then send it to the open chat. Or send it to yourself and forward it to five groups.',
      note: 'open chat · yourself · forward',
      accent: 'bg-coral',
    },
  ]
  return (
    <section id="how" className="scroll-mt-20 border-b-2 border-ink bg-surface-2/50 py-14 sm:py-20">
      <div className="shell">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">How it works</p>
            <h2 className="mt-2 max-w-[20ch] font-display text-[clamp(2.1rem,4.6vw,3.6rem)] font-semibold leading-[0.96] tracking-[-0.05em]">
              Three moves.
              <br />
              No timeline gymnastics.
            </h2>
          </div>
          <p className="max-w-[34ch] text-[0.86rem] leading-relaxed text-muted sm:text-right">
            A sound sticker is two files in one WhatsApp message: an animated WebP and an Opus track. We hide the boring part.
          </p>
        </div>

        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = step.icon
            return (
              <article key={step.title} className="group relative border-2 border-ink bg-paper p-5 shadow-[4px_4px_0_0_var(--ink)] transition hover:-translate-y-1 hover:shadow-[7px_7px_0_0_var(--ink)]">
                <div className="flex items-start justify-between">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink ${step.accent}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-display text-5xl font-semibold leading-none text-ink/10">0{index + 1}</span>
                </div>
                <h3 className="mt-6 font-display text-2xl font-semibold tracking-[-0.04em]">{step.title}</h3>
                <p className="mt-2 text-[0.84rem] leading-relaxed text-muted">{step.body}</p>
                <p className="mt-4 border-t-2 border-dashed border-line pt-3 font-mono text-[0.56rem] uppercase tracking-[0.12em] text-muted">{step.note}</p>
              </article>
            )
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {['512 px', '≤ 500 KB', '10 s sweet spot', '30 s max', 'WebP + Opus', '1:1 crop'].map((chip) => (
            <span key={chip} className="chip bg-paper">
              {chip}
            </span>
          ))}
          <span className="ml-auto font-mono text-[0.56rem] uppercase tracking-[0.12em] text-muted">and yes, the sound loops with it</span>
        </div>
      </div>
    </section>
  )
}

function SoundPack() {
  const preview = usePreview()
  const [active, setActive] = useState<string | null>(null)
  const [loading, setLoading] = useState<string | null>(null)

  useEffect(() => {
    if (!preview.playing) setActive(null)
  }, [preview.playing])

  const play = async (id: string) => {
    const preset = getPreset(id)
    if (!preset) return
    if (active === id && preview.playing) {
      preview.stop()
      return
    }
    setLoading(id)
    try {
      const blob = await renderPreset(id)
      setActive(id)
      await preview.play(blob, 0, preset.duration)
    } finally {
      setLoading(null)
    }
  }

  return (
    <section id="sounds" className="scroll-mt-20 border-b-2 border-ink bg-paper py-14 sm:py-20">
      <div className="shell">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">The house pack</p>
            <h2 className="mt-2 max-w-[22ch] font-display text-[clamp(2.1rem,4.6vw,3.6rem)] font-semibold leading-[0.96] tracking-[-0.05em]">
              Twelve noises.
              <br />
              Zero downloads.
            </h2>
          </div>
          <p className="max-w-[34ch] text-[0.86rem] leading-relaxed text-muted sm:text-right">
            Synthesised live with Web Audio, not sampled from anyone’s record. Tap one to hear it; use it in the studio above.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {SOUND_PRESETS.map((preset) => {
            const playing = active === preset.id && preview.playing
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => void play(preset.id)}
                className={`group relative flex min-h-[132px] flex-col justify-between overflow-hidden border-2 border-ink p-3 text-left transition hover:-translate-y-1 ${
                  playing ? 'bg-lime shadow-[4px_4px_0_0_var(--ink)]' : 'bg-surface shadow-[3px_3px_0_0_var(--ink)] hover:shadow-[5px_5px_0_0_var(--ink)]'
                }`}
                aria-pressed={playing}
                aria-label={`${playing ? 'Stop' : 'Preview'} ${preset.name}`}
              >
                <div className="flex w-full items-start justify-between">
                  <span className="text-3xl leading-none" aria-hidden="true">
                    {preset.emoji}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-paper">
                    {loading === preset.id ? (
                      <span className="h-3 w-3 animate-spin rounded-full border border-ink border-t-transparent" />
                    ) : playing ? (
                      <Pause className="h-3 w-3 fill-current" />
                    ) : (
                      <Play className="ml-0.5 h-3 w-3 fill-current" />
                    )}
                  </span>
                </div>
                <div>
                  <p className="font-display text-[0.95rem] font-semibold leading-tight">{preset.name}</p>
                  <p className="text-[0.68rem] leading-tight text-muted">{preset.hint}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-mono text-[0.55rem] uppercase tracking-[0.1em] text-muted">{formatClock(preset.duration, true)}</span>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: preset.accent, border: '1px solid var(--ink)' }} />
                  </div>
                </div>
              </button>
            )
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-muted">Twelve built in · bring your own too</p>
          <button type="button" onClick={() => scrollTo('studio')} className="btn btn-sm">
            Use one in the studio <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  )
}

function ExtensionMock() {
  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <div className="absolute -left-3 -top-3 h-full w-full rotate-[1.5deg] border-2 border-ink bg-lime/20" aria-hidden="true" />
      <div className="relative overflow-hidden rounded-[18px] border-2 border-ink bg-[#efeae2] text-ink shadow-[10px_10px_0_0_#000]">
        <div className="flex items-center gap-2 border-b-2 border-ink bg-surface px-3 py-2">
          <span className="flex gap-1">
            <span className="h-2.5 w-2.5 rounded-full border border-ink bg-coral" />
            <span className="h-2.5 w-2.5 rounded-full border border-ink bg-lime" />
            <span className="h-2.5 w-2.5 rounded-full border border-ink bg-mint" />
          </span>
          <div className="mx-auto flex min-w-0 flex-1 max-w-[280px] items-center justify-center gap-1.5 rounded-full border border-line bg-paper px-2 py-0.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#39b86b]" />
            <span className="truncate font-mono text-[0.5rem] tracking-tight text-muted">web.whatsapp.com</span>
          </div>
          <span className="w-10" />
        </div>

        <div className="flex h-[360px]">
          <div className="relative flex-1 overflow-hidden">
            <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(circle, #0b0d0c 1px, transparent 1px)', backgroundSize: '18px 18px' }} />
            <div className="relative flex items-center justify-between border-b border-ink/10 bg-[#f0f2f5]/90 px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-ink bg-violet text-[0.58rem] font-bold">S</span>
                <div>
                  <p className="text-[0.7rem] font-semibold leading-none">Saturday plans</p>
                  <p className="mt-0.5 text-[0.5rem] text-muted">4 people · online</p>
                </div>
              </div>
              <span className="text-[0.55rem] text-muted">⋯</span>
            </div>
            <div className="relative space-y-2 p-3">
              <div className="ml-auto w-fit max-w-[82%] rounded-[10px] rounded-tr-none border border-[#c5e8b8] bg-[#d9fdd3] px-2 py-1.5 shadow-sm">
                <p className="text-[0.68rem]">made a sticker</p>
                <div className="mt-1.5 w-[128px] rounded-[10px] border border-ink bg-lime p-1.5">
                  <div className="flex aspect-square items-center justify-center rounded-md border border-ink bg-[#efffc0] text-3xl">🎉</div>
                  <div className="mt-1 flex items-center gap-1">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full border border-ink bg-paper">
                      <Play className="ml-0.5 h-2 w-2 fill-current" />
                    </span>
                    <span className="text-[0.45rem] font-semibold uppercase tracking-wider">sound</span>
                    <span className="ml-auto flex items-end gap-[1px]" aria-hidden="true">
                      {[3, 6, 4, 8, 5, 7].map((height, index) => (
                        <span key={index} className="w-[2px] rounded-full bg-ink/60" style={{ height }} />
                      ))}
                    </span>
                  </div>
                </div>
                <p className="mt-1 text-right text-[0.45rem] text-[#5b7c54]">0:01.6 · ✓✓</p>
              </div>
              <div className="w-fit max-w-[70%] rounded-[10px] rounded-tl-none border border-ink/10 bg-white px-2 py-1.5 shadow-sm">
                <p className="text-[0.68rem]">ok that’s cursed 💀</p>
              </div>
              <div className="ml-auto w-fit max-w-[70%] rounded-[10px] rounded-tr-none border border-[#c5e8b8] bg-[#d9fdd3] px-2 py-1.5 shadow-sm">
                <p className="text-[0.68rem]">thank you</p>
              </div>
            </div>
          </div>

          <div className="w-[176px] shrink-0 border-l-2 border-ink bg-paper p-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1">
                <span className="flex h-4 w-4 items-center justify-center rounded-[5px] border border-ink bg-ink">
                  <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                </span>
                <span className="font-display text-[0.56rem] font-semibold tracking-[-0.04em]">sonicsticker</span>
              </span>
              <span className="h-1.5 w-1.5 rounded-full bg-[#39b86b]" />
            </div>
            <div className="mt-1.5 flex gap-1 border border-ink bg-surface-2 p-0.5">
              <span className="flex-1 bg-ink px-1 py-0.5 text-center font-mono text-[0.4rem] uppercase text-paper">create</span>
              <span className="flex-1 px-1 py-0.5 text-center font-mono text-[0.4rem] uppercase text-muted">library</span>
            </div>
            <div className="checker mt-1.5 flex aspect-square items-center justify-center border border-ink">
              <span className="text-4xl">🎉</span>
            </div>
            <div className="mt-1.5 border border-ink bg-stage px-1.5 py-1 text-white">
              <div className="flex items-center gap-1">
                <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-lime text-ink">
                  <Play className="ml-[1px] h-1.5 w-1.5 fill-current" />
                </span>
                <span className="text-[0.42rem] font-semibold uppercase tracking-wider">Tada · 0:01.6</span>
              </div>
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden border border-ink bg-surface">
              <div className="h-full w-3/4 bg-lime" />
            </div>
            <button type="button" tabIndex={-1} className="mt-1.5 flex w-full items-center justify-center gap-1 border border-ink bg-lime py-1 font-display text-[0.55rem] font-semibold text-lime-ink shadow-[1px_1px_0_0_#000]">
              <Send className="h-2 w-2" /> Send to WhatsApp
            </button>
            <p className="mt-1 text-center font-mono text-[0.38rem] uppercase tracking-wider text-muted">open chat · send ✓</p>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-4 -right-3 rotate-[-4deg] border-2 border-ink bg-lime px-2.5 py-1 font-mono text-[0.55rem] uppercase tracking-[0.12em] text-lime-ink shadow-[2px_2px_0_0_#000]">
        right next to the chat
      </div>
    </div>
  )
}

function ExtensionSection() {
  const [copied, setCopied] = useState(false)
  const steps = '1. Open chrome://extensions\n2. Turn on Developer mode\n3. Click "Load unpacked"\n4. Choose the unzipped SonicSticker folder\n5. Pin SonicSticker and open web.whatsapp.com'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(steps)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section id="extension" className="scroll-mt-20 border-b-2 border-ink bg-ink py-14 text-paper sm:py-20">
      <div className="shell grid items-center gap-12 lg:grid-cols-[0.92fr_1.08fr]">
        <div>
          <span className="chip border-paper/30 bg-white/5 text-lime">
            <Globe className="h-3 w-3" /> The side panel
          </span>
          <h2 className="mt-4 font-display text-[clamp(2.4rem,5.2vw,4.2rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
            Lives next to
            <br />
            the chat.
          </h2>
          <p className="mt-4 max-w-[44ch] text-[0.9rem] leading-relaxed text-paper/60">
            Open WhatsApp Web, open the SonicSticker side panel, and send the sticker without copying files around. The extension
            uses WhatsApp Web’s own sticker path — the same one its built-in editor uses.
          </p>

          <ol className="mt-6 space-y-3">
            {[
              ['Download the zip', 'Grab the latest release and unzip it somewhere permanent.'],
              ['Load it in Chrome', 'Open chrome://extensions, turn on Developer mode, then “Load unpacked”.'],
              ['Make and send', 'Open web.whatsapp.com, open a chat, and use the side panel.'],
            ].map(([title, body], index) => (
              <li key={title} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-lime/40 font-mono text-[0.6rem] text-lime">
                  {index + 1}
                </span>
                <div>
                  <p className="font-display text-[0.92rem] font-semibold">{title}</p>
                  <p className="text-[0.76rem] leading-snug text-paper/45">{body}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-6 flex flex-wrap gap-2">
            <a href={RELEASES} target="_blank" rel="noreferrer" className="btn btn-primary">
              <Download className="h-4 w-4" /> Download extension
            </a>
            <button type="button" onClick={() => void copy()} className="btn border-paper/25 bg-white/5 text-paper shadow-none hover:bg-white/10">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Steps copied' : 'Copy install steps'}
            </button>
            <a href={REPO} target="_blank" rel="noreferrer" className="btn border-paper/25 bg-transparent text-paper shadow-none hover:bg-white/10">
              <GithubGlyph className="h-4 w-4" /> Source
            </a>
          </div>

          <p className="mt-4 max-w-[48ch] text-[0.68rem] leading-relaxed text-paper/35">
            Chrome 116+, Edge or Brave. The web studio above can also send once the extension is installed. Unofficial tool:
            sound stickers are still rolling out, and the recipient needs a recent WhatsApp to hear them.
          </p>
        </div>

        <div className="pb-4">
          <ExtensionMock />
        </div>
      </div>
    </section>
  )
}

function Faq() {
  const questions = [
    {
      q: 'Will the other person actually hear it?',
      a: 'On WhatsApp versions that play sound stickers, yes — the sticker arrives with a separate Opus audio track. On older versions the sticker still arrives and animates, but it stays silent. Sound stickers are rolling out, so update WhatsApp if you can.',
    },
    {
      q: 'Is this official WhatsApp software?',
      a: 'No. SonicSticker is an independent, open-source project. Sending goes through WhatsApp Web’s internal modules because there is no public API for sound stickers. WhatsApp can change those internals at any time, and unofficial clients carry account risk. Keep it personal and non-spammy.',
    },
    {
      q: 'Do my files leave my device?',
      a: 'Not for encoding. The picture, sound, trim and sticker are handled in your browser. The finished WebP and audio only go to WhatsApp when you press Send. There are no SonicSticker accounts, analytics or servers.',
    },
    {
      q: 'Can I use it on my phone?',
      a: 'The web studio runs in mobile Chrome, so you can make and download a sticker there. Automatic sending needs desktop WhatsApp Web and the extension. On a phone, share or download the .webp + .ogg pair and use a sticker-import app if your WhatsApp build supports sound stickers.',
    },
    {
      q: 'What are the limits?',
      a: 'The sticker is 512 × 512, capped at 500 KB, with an Ogg/Opus sound under 1 MB. Ten seconds is the sweet spot; thirty seconds is the hard ceiling. Long, high-motion clips get fewer frames so they still fit.',
    },
    {
      q: 'Why does sending need an extension?',
      a: 'WhatsApp has no public way to send a sound sticker. The extension runs inside your signed-in WhatsApp Web tab and uses the same sticker message path as WhatsApp’s own editor. The website hands the finished pair to the extension when you press Send.',
    },
  ]

  return (
    <section id="faq" className="scroll-mt-20 border-b-2 border-ink bg-paper py-14 sm:py-20">
      <div className="shell grid gap-8 lg:grid-cols-[0.7fr_1.3fr]">
        <div>
          <p className="eyebrow">Questions, answered</p>
          <h2 className="mt-2 font-display text-[clamp(2.1rem,4.6vw,3.6rem)] font-semibold leading-[0.96] tracking-[-0.05em]">
            Before you
            <br />
            press send.
          </h2>
          <p className="mt-4 max-w-[30ch] text-[0.84rem] leading-relaxed text-muted">
            The honest version, including the bits about unofficial APIs and account risk.
          </p>
        </div>
        <div className="border-t-2 border-ink">
          {questions.map((item) => (
            <details key={item.q} className="faq group border-b-2 border-ink py-4">
              <summary className="flex cursor-pointer items-start justify-between gap-4">
                <span className="font-display text-[1.02rem] font-semibold leading-snug tracking-[-0.02em]">{item.q}</span>
                <span className="faq-plus mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-ink font-mono text-sm transition-transform">
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-[62ch] pr-8 text-[0.84rem] leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="noise relative overflow-hidden border-b-2 border-ink bg-lime py-14 sm:py-20">
      <div className="pointer-events-none absolute -right-10 -top-10 select-none font-display text-[16rem] font-semibold leading-none tracking-[-0.08em] text-ink/[0.06]" aria-hidden="true">
        NOISE
      </div>
      <div className="shell relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-lime-ink/60">Your turn</p>
          <h2 className="mt-2 max-w-[16ch] font-display text-[clamp(2.6rem,6vw,5.2rem)] font-semibold leading-[0.9] tracking-[-0.06em] text-lime-ink">
            Your group chat is not ready.
          </h2>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <a href="#studio" className="btn border-lime-ink bg-lime-ink text-lime shadow-[4px_4px_0_0_rgba(11,13,12,0.35)]">
            <Sparkles className="h-4 w-4" /> Make one now
          </a>
          <a href="#extension" className="btn border-lime-ink bg-transparent text-lime-ink shadow-none hover:bg-lime-ink/10">
            Get the extension <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="bg-paper py-10">
      <div className="shell">
        <div className="flex flex-col gap-8 border-b-2 border-line pb-8 md:flex-row md:justify-between">
          <div className="max-w-[34ch]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border-2 border-ink bg-ink">
                <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
                  <path d="M9.5 25.2h4.1l2.6-8.8 4.9 17.9 4.4-22 4.6 15.4 2.4-2.5h6" fill="none" stroke="var(--lime)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" />
                </svg>
              </span>
              <span className="font-display text-lg font-semibold tracking-[-0.05em]">
                sonic<span className="text-muted">sticker</span>
              </span>
            </div>
            <p className="mt-3 text-[0.78rem] leading-relaxed text-muted">
              Sound stickers for WhatsApp, made in the browser. Small, local-first and a little too much fun.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 text-[0.76rem] sm:grid-cols-3">
            <div>
              <p className="font-mono text-[0.56rem] uppercase tracking-[0.12em] text-muted">Product</p>
              <div className="mt-2 grid gap-1.5">
                <a href="#studio" className="hover:underline">Studio</a>
                <a href="#sounds" className="hover:underline">Sound pack</a>
                <a href="#extension" className="hover:underline">Extension</a>
              </div>
            </div>
            <div>
              <p className="font-mono text-[0.56rem] uppercase tracking-[0.12em] text-muted">Open source</p>
              <div className="mt-2 grid gap-1.5">
                <a href={REPO} target="_blank" rel="noreferrer" className="hover:underline">GitHub</a>
                <a href={RELEASES} target="_blank" rel="noreferrer" className="hover:underline">Releases</a>
                <a href={`${REPO}/blob/main/docs/ARCHITECTURE.md`} target="_blank" rel="noreferrer" className="hover:underline">Architecture</a>
              </div>
            </div>
            <div>
              <p className="font-mono text-[0.56rem] uppercase tracking-[0.12em] text-muted">Small print</p>
              <div className="mt-2 grid gap-1.5">
                <a href={`${REPO}/blob/main/PRIVACY.md`} target="_blank" rel="noreferrer" className="hover:underline">Privacy</a>
                <a href={`${REPO}/blob/main/LICENSE`} target="_blank" rel="noreferrer" className="hover:underline">MIT license</a>
                <a href={`${REPO}/issues`} target="_blank" rel="noreferrer" className="hover:underline">Report a bug</a>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-2 font-mono text-[0.55rem] uppercase tracking-[0.1em] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>Not affiliated with WhatsApp or Meta. Use responsibly.</p>
          <p>
            Made by{' '}
            <a href="https://github.com/Bilalmesk" target="_blank" rel="noreferrer" className="text-ink underline decoration-dotted">
              @Bilalmesk
            </a>{' '}
            · {new Date().getFullYear()}
          </p>
        </div>
      </div>
    </footer>
  )
}

export default function App() {
  const [theme, toggleTheme] = useTheme()
  return (
    <div className="min-h-dvh bg-paper">
      <Nav theme={theme} toggleTheme={toggleTheme} />
      <main>
        <Hero />
        <Ticker />
        <StudioSection />
        <HowItWorks />
        <SoundPack />
        <ExtensionSection />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}
