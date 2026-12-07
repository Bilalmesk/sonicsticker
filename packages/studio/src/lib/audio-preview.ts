let context: AudioContext | null = null
let current: { source: AudioBufferSourceNode; gain: GainNode; token: number } | null = null
let token = 0
const decoded = new WeakMap<Blob, Promise<AudioBuffer>>()
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

function ensureContext(): AudioContext {
  if (!context) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) throw new Error('Web Audio is not available in this browser.')
    context = new Ctor({ latencyHint: 'interactive' })
  }
  return context
}

export function decodeForPreview(blob: Blob): Promise<AudioBuffer> {
  let pending = decoded.get(blob)
  if (!pending) {
    pending = (async () => {
      const bytes = await blob.arrayBuffer()
      return ensureContext().decodeAudioData(bytes)
    })()
    pending.catch(() => decoded.delete(blob))
    decoded.set(blob, pending)
  }
  return pending
}

export function stopPreview(): void {
  if (current) {
    try {
      current.source.stop()
    } catch {
      // already finished
    }
    current = null
    token++
    emit()
  }
}

export async function playSegment(blob: Blob, start: number, duration: number): Promise<void> {
  stopPreview()
  const ctx = ensureContext()
  if (ctx.state === 'suspended') await ctx.resume()
  const buffer = await decodeForPreview(blob)
  const offset = Math.max(0, Math.min(start, Math.max(0, buffer.duration - 0.02)))
  const length = Math.max(0.05, Math.min(duration, buffer.duration - offset))
  const source = ctx.createBufferSource()
  const gain = ctx.createGain()
  gain.gain.value = 1
  source.buffer = buffer
  source.connect(gain).connect(ctx.destination)
  const myToken = ++token
  current = { source, gain, token: myToken }
  source.onended = () => {
    if (current?.token === myToken) {
      current = null
      emit()
    }
  }
  source.start(0, offset, length)
  emit()
}

export function previewPlaying(): boolean {
  return current !== null
}

export function subscribePreview(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** A PHP-style beep for the landing page demo. */
export async function playDemoCue(): Promise<void> {
  const ctx = ensureContext()
  if (ctx.state === 'suspended') await ctx.resume()
  stopPreview()
  const now = ctx.currentTime
  const master = ctx.createGain()
  master.gain.setValueAtTime(0.0001, now)
  master.gain.linearRampToValueAtTime(0.35, now + 0.02)
  master.gain.exponentialRampToValueAtTime(0.0001, now + 1.1)
  master.connect(ctx.destination)
  const chord = [523.25, 659.25, 783.99]
  chord.forEach((freq, index) => {
    const node = ctx.createOscillator()
    node.type = index === 2 ? 'triangle' : 'sine'
    node.frequency.value = freq
    node.connect(master)
    node.start(now)
    node.stop(now + 1.15)
  })
  const pop = ctx.createOscillator()
  const popGain = ctx.createGain()
  pop.frequency.setValueAtTime(900, now)
  pop.frequency.exponentialRampToValueAtTime(120, now + 0.16)
  popGain.gain.setValueAtTime(0.45, now)
  popGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2)
  pop.connect(popGain).connect(ctx.destination)
  pop.start(now)
  pop.stop(now + 0.22)
}
