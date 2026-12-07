/**
 * The built-in sound pack is synthesised with Web Audio, in the browser, at the moment it is needed.
 * That keeps the extension download small, works offline and avoids licensing questions around samples.
 */
import { playSegment } from './audio-preview'

export interface SoundPreset {
  id: string
  name: string
  emoji: string
  hint: string
  accent: string
  duration: number
}

export const SOUND_PRESETS: SoundPreset[] = [
  { id: 'airhorn', name: 'Airhorn', emoji: '📢', hint: 'Three blasts', accent: 'var(--lime)', duration: 1.45 },
  { id: 'pop', name: 'Pop', emoji: '🫧', hint: 'Bubble pop', accent: 'var(--mint)', duration: 0.42 },
  { id: 'ding', name: 'Ding', emoji: '🔔', hint: 'Clean bell', accent: 'var(--sky)', duration: 1.25 },
  { id: 'whoosh', name: 'Whoosh', emoji: '💨', hint: 'Quick swipe', accent: 'var(--violet)', duration: 1.15 },
  { id: 'boom', name: 'Boom', emoji: '💥', hint: 'Cinematic hit', accent: 'var(--coral)', duration: 1.05 },
  { id: 'coin', name: 'Coin', emoji: '🪙', hint: 'Retro points', accent: 'var(--lime)', duration: 0.62 },
  { id: 'laser', name: 'Laser', emoji: '🔫', hint: 'Pew pew', accent: 'var(--coral)', duration: 0.5 },
  { id: 'riser', name: 'Riser', emoji: '🚀', hint: 'Build tension', accent: 'var(--violet)', duration: 1.85 },
  { id: 'tada', name: 'Tada', emoji: '🎉', hint: 'Big reveal', accent: 'var(--lime)', duration: 1.65 },
  { id: 'boing', name: 'Boing', emoji: '🪀', hint: 'Springy', accent: 'var(--mint)', duration: 0.85 },
  { id: 'drumroll', name: 'Drumroll', emoji: '🥁', hint: 'Before the drop', accent: 'var(--coral)', duration: 1.45 },
  { id: 'chime', name: 'Chime', emoji: '✨', hint: 'Soft sparkle', accent: 'var(--sky)', duration: 1.9 },
]

const SAMPLE_RATE = 48_000
const cache = new Map<string, Promise<Blob>>()

type Dest = AudioNode

function osc(
  ctx: OfflineAudioContext,
  type: OscillatorType,
  startFreq: number,
  endFreq: number,
  start: number,
  duration: number,
  gain: number,
  dest: Dest,
  detune = 0,
): void {
  const node = ctx.createOscillator()
  const amp = ctx.createGain()
  node.type = type
  node.detune.value = detune
  node.frequency.setValueAtTime(Math.max(20, startFreq), start)
  if (endFreq !== startFreq) node.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration)
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.linearRampToValueAtTime(gain, start + Math.min(0.018, duration / 4))
  amp.gain.setValueAtTime(gain, start + duration * 0.55)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  node.connect(amp).connect(dest)
  node.start(start)
  node.stop(start + duration + 0.02)
}

function noise(
  ctx: OfflineAudioContext,
  start: number,
  duration: number,
  gain: number,
  filter: BiquadFilterType,
  startFreq: number,
  endFreq: number,
  dest: Dest,
  q = 0.9,
): void {
  const buffer = ctx.createBuffer(1, Math.ceil(duration * SAMPLE_RATE) + 1, SAMPLE_RATE)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const biquad = ctx.createBiquadFilter()
  biquad.type = filter
  biquad.Q.value = q
  biquad.frequency.setValueAtTime(Math.max(30, startFreq), start)
  biquad.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), start + duration)
  const amp = ctx.createGain()
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.linearRampToValueAtTime(gain, start + duration * 0.18)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  source.connect(biquad).connect(amp).connect(dest)
  source.start(start)
  source.stop(start + duration + 0.02)
}

function makeNoise(ctx: OfflineAudioContext, duration: number): AudioBufferSourceNode {
  const buffer = ctx.createBuffer(1, Math.ceil(duration * SAMPLE_RATE), SAMPLE_RATE)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = ctx.createBufferSource()
  source.buffer = buffer
  return source
}

function stab(ctx: OfflineAudioContext, freqs: number[], start: number, duration: number, gain: number, dest: Dest): void {
  for (const freq of freqs) osc(ctx, 'sawtooth', freq, freq * 0.985, start, duration, gain, dest, 4)
}

function bake(id: string, ctx: OfflineAudioContext, master: AudioNode): void {
  switch (id) {
    case 'airhorn': {
      const chord = [392, 493.88, 587.33]
      stab(ctx, chord, 0.02, 0.42, 0.16, master)
      stab(ctx, chord, 0.5, 0.36, 0.16, master)
      stab(ctx, chord, 0.92, 0.5, 0.17, master)
      osc(ctx, 'square', 196, 185, 0.02, 1.35, 0.035, master)
      break
    }
    case 'pop':
      osc(ctx, 'sine', 720, 130, 0.005, 0.2, 0.65, master)
      noise(ctx, 0.0, 0.05, 0.18, 'highpass', 1600, 900, master)
      break
    case 'ding':
      osc(ctx, 'sine', 880, 878, 0.01, 1.15, 0.42, master)
      osc(ctx, 'sine', 1320, 1318, 0.01, 0.95, 0.2, master)
      osc(ctx, 'sine', 1760, 1755, 0.01, 0.7, 0.1, master)
      break
    case 'whoosh':
      noise(ctx, 0.02, 1.05, 0.4, 'bandpass', 260, 4200, master, 1.4)
      noise(ctx, 0.45, 0.62, 0.18, 'highpass', 900, 3800, master)
      break
    case 'boom':
      osc(ctx, 'sine', 110, 36, 0.01, 0.95, 0.9, master)
      noise(ctx, 0.01, 0.6, 0.35, 'lowpass', 520, 90, master)
      osc(ctx, 'triangle', 220, 55, 0.01, 0.35, 0.2, master)
      break
    case 'coin':
      osc(ctx, 'square', 987.77, 987.77, 0.01, 0.1, 0.16, master)
      osc(ctx, 'square', 1318.5, 1318.5, 0.12, 0.34, 0.16, master)
      osc(ctx, 'sine', 2637, 2637, 0.12, 0.3, 0.08, master)
      break
    case 'laser':
      osc(ctx, 'sawtooth', 2200, 160, 0.005, 0.42, 0.3, master)
      osc(ctx, 'square', 1600, 120, 0.005, 0.36, 0.1, master)
      break
    case 'riser':
      osc(ctx, 'sawtooth', 160, 1500, 0.02, 1.65, 0.18, master)
      osc(ctx, 'sawtooth', 240, 2240, 0.02, 1.65, 0.1, master, 7)
      noise(ctx, 0.05, 1.6, 0.22, 'bandpass', 300, 6000, master, 1.2)
      break
    case 'tada': {
      const chord = [261.63, 329.63, 392, 523.25]
      stab(ctx, chord, 0.02, 0.7, 0.12, master)
      stab(ctx, chord, 0.5, 0.95, 0.11, master)
      osc(ctx, 'sine', 1046.5, 1046.5, 0.52, 1.05, 0.12, master)
      osc(ctx, 'sine', 1568, 1568, 0.55, 0.85, 0.07, master)
      noise(ctx, 0.5, 0.5, 0.1, 'highpass', 3000, 7000, master)
      break
    }
    case 'boing': {
      const node = ctx.createOscillator()
      const lfo = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      const amp = ctx.createGain()
      node.type = 'sine'
      node.frequency.setValueAtTime(360, 0.01)
      node.frequency.exponentialRampToValueAtTime(110, 0.7)
      lfo.frequency.value = 18
      lfoGain.gain.value = 38
      amp.gain.setValueAtTime(0.0001, 0.01)
      amp.gain.linearRampToValueAtTime(0.5, 0.04)
      amp.gain.exponentialRampToValueAtTime(0.0001, 0.8)
      lfo.connect(lfoGain).connect(node.frequency)
      node.connect(amp).connect(master)
      node.start(0.01)
      node.stop(0.82)
      lfo.start(0.01)
      lfo.stop(0.82)
      break
    }
    case 'drumroll': {
      for (let i = 0; i < 22; i++) {
        const t = 0.02 + i * 0.058
        noise(ctx, t, 0.045, 0.12 + i * 0.008, 'highpass', 1400, 2200, master)
      }
      osc(ctx, 'sine', 95, 70, 0.02, 1.2, 0.18, master)
      osc(ctx, 'triangle', 220, 240, 0.02, 0.3, 0.08, master)
      break
    }
    case 'chime': {
      const carrier = ctx.createOscillator()
      const modulator = ctx.createOscillator()
      const modGain = ctx.createGain()
      const amp = ctx.createGain()
      carrier.frequency.value = 659.25
      modulator.frequency.value = 923
      modGain.gain.setValueAtTime(180, 0.01)
      modGain.gain.exponentialRampToValueAtTime(2, 1.8)
      modulator.connect(modGain).connect(carrier.frequency)
      amp.gain.setValueAtTime(0.0001, 0.01)
      amp.gain.linearRampToValueAtTime(0.28, 0.04)
      amp.gain.exponentialRampToValueAtTime(0.0001, 1.85)
      carrier.connect(amp).connect(master)
      carrier.start(0.01)
      carrier.stop(1.9)
      modulator.start(0.01)
      modulator.stop(1.9)
      osc(ctx, 'sine', 1318.5, 1318.5, 0.02, 1.4, 0.06, master)
      break
    }
    default:
      break
  }
}

function normalize(samples: Float32Array, target = 0.92): void {
  let peak = 0
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
  if (peak <= 1e-5) return
  const gain = target / peak
  for (let i = 0; i < samples.length; i++) samples[i] = samples[i]! * gain
}

function encodeWav(samples: Float32Array): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
  }
  write(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, SAMPLE_RATE, true)
  view.setUint32(28, SAMPLE_RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  let offset = 44
  for (const sample of samples) {
    const value = Math.max(-1, Math.min(1, sample))
    view.setInt16(offset, value < 0 ? value * 0x8000 : value * 0x7fff, true)
    offset += 2
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

async function render(preset: SoundPreset): Promise<Blob> {
  const length = Math.ceil(preset.duration * SAMPLE_RATE)
  const ctx = new OfflineAudioContext(1, length, SAMPLE_RATE)
  const master = ctx.createGain()
  master.gain.value = 0.85
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.knee.value = 8
  limiter.ratio.value = 6
  master.connect(limiter).connect(ctx.destination)
  bake(preset.id, ctx, master)
  const rendered = await ctx.startRendering()
  const samples = new Float32Array(rendered.getChannelData(0))
  normalize(samples)
  return encodeWav(samples)
}

export function getPreset(id: string): SoundPreset | undefined {
  return SOUND_PRESETS.find((preset) => preset.id === id)
}

export function renderPreset(id: string): Promise<Blob> {
  const preset = getPreset(id)
  if (!preset) return Promise.reject(new Error(`Unknown sound preset: ${id}`))
  let pending = cache.get(id)
  if (!pending) {
    pending = render(preset)
    pending.catch(() => cache.delete(id))
    cache.set(id, pending)
  }
  return pending
}

/** Plays a short preview of a packaged sound without touching the studio's selection. */
export async function previewPreset(id: string): Promise<void> {
  const blob = await renderPreset(id)
  await playSegment(blob, 0, getPreset(id)?.duration ?? 1)
}
