import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { cn } from '../lib/cn'
import { clamp, formatClock } from '../lib/format'

interface TrimRangeProps {
  duration: number
  value: { start: number; end: number }
  onChange: (next: { start: number; end: number }) => void
  peaks?: number[]
  minGap?: number
  maxWindow?: number
  label: string
  disabled?: boolean
  accent?: 'lime' | 'coral'
  tone?: 'paper' | 'stage'
}

type Handle = 'start' | 'end'

function barsFrom(peaks: number[] | undefined, count = 96): number[] {
  if (!peaks?.length) {
    return Array.from({ length: count }, (_, i) => 0.35 + 0.25 * Math.abs(Math.sin(i * 0.47) * Math.cos(i * 0.13)))
  }
  const step = Math.max(1, Math.ceil(peaks.length / count))
  const out: number[] = []
  let max = 0
  for (let i = 0; i < peaks.length; i += step) {
    let value = 0
    for (let j = i; j < Math.min(peaks.length, i + step); j++) value = Math.max(value, peaks[j] ?? 0)
    out.push(value)
    if (value > max) max = value
  }
  return out.map((value) => (max ? value / max : 0.2))
}

export function TrimRange({
  duration,
  value,
  onChange,
  peaks,
  minGap = 0.3,
  maxWindow,
  label,
  disabled = false,
  accent = 'lime',
  tone = 'paper',
}: TrimRangeProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<Handle | null>(null)
  const valueRef = useRef(value)
  valueRef.current = value
  const [dragging, setDragging] = useState<Handle | null>(null)
  const bars = barsFrom(peaks)

  const safeDuration = Math.max(duration, 0.001)
  const startPct = clamp((value.start / safeDuration) * 100, 0, 100)
  const endPct = clamp((value.end / safeDuration) * 100, startPct, 100)
  const selectedPct = Math.max(0, endPct - startPct)

  const commit = useCallback(
    (handle: Handle, raw: number) => {
      const current = valueRef.current
      const limit = maxWindow ? Math.min(maxWindow, safeDuration) : safeDuration
      let start = current.start
      let end = current.end
      if (handle === 'start') {
        start = clamp(raw, Math.max(0, end - limit), end - minGap)
      } else {
        end = clamp(raw, start + minGap, Math.min(safeDuration, start + limit))
      }
      start = clamp(start, 0, safeDuration - minGap)
      end = clamp(end, start + minGap, safeDuration)
      if (Math.abs(start - current.start) > 0.0005 || Math.abs(end - current.end) > 0.0005) {
        onChange({ start: +start.toFixed(3), end: +end.toFixed(3) })
      }
    },
    [maxWindow, minGap, onChange, safeDuration],
  )

  const timeAt = useCallback(
    (clientX: number): number => {
      const rect = trackRef.current?.getBoundingClientRect()
      if (!rect || rect.width === 0) return 0
      return clamp(((clientX - rect.left) / rect.width) * safeDuration, 0, safeDuration)
    },
    [safeDuration],
  )

  const beginDrag = (handle: Handle, event: ReactPointerEvent) => {
    if (disabled) return
    event.preventDefault()
    setDragging(handle)
    dragRef.current = handle
    commit(handle, timeAt(event.clientX))
  }

  useEffect(() => {
    if (!dragging) return
    const onMove = (event: PointerEvent) => {
      if (dragRef.current) commit(dragRef.current, timeAt(event.clientX))
    }
    const onUp = () => {
      dragRef.current = null
      setDragging(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [commit, dragging, timeAt])

  const onTrackPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled) return
    const time = timeAt(event.clientX)
    const distanceToStart = Math.abs(time - value.start)
    const distanceToEnd = Math.abs(time - value.end)
    beginDrag(distanceToStart <= distanceToEnd ? 'start' : 'end', event)
  }

  const onKey = (handle: Handle, event: ReactKeyboardEvent) => {
    if (disabled) return
    const step = event.shiftKey ? 1 : 0.1
    let delta = 0
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') delta = -step
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') delta = step
    else if (event.key === 'Home') {
      event.preventDefault()
      commit(handle, 0)
      return
    } else if (event.key === 'End') {
      event.preventDefault()
      commit(handle, safeDuration)
      return
    } else return
    event.preventDefault()
    commit(handle, (handle === 'start' ? value.start : value.end) + delta)
  }

  const accentClass = accent === 'coral' ? 'bg-coral' : 'bg-lime'
  const accentText = tone === 'stage' ? 'text-lime' : 'text-ink'
  const mutedText = tone === 'stage' ? 'text-white/45' : 'text-muted'
  const trackBorder = tone === 'stage' ? 'border-white/25' : 'border-ink'

  return (
    <div className={cn('select-none', disabled && 'opacity-50')} data-dragging={dragging ?? undefined}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className={cn('font-mono text-[0.62rem] uppercase tracking-[0.12em]', mutedText)}>{label}</span>
        <span className={cn('font-mono text-[0.65rem] tabular-nums', mutedText)}>
          <b className={cn('font-semibold', accentText)}>{formatClock(value.start, true)}</b>
          {' — '}
          {formatClock(value.end, true)}
          <span className="ml-1.5 opacity-60">({formatClock(value.end - value.start, true)})</span>
        </span>
      </div>
      <div
        ref={trackRef}
        onPointerDown={onTrackPointerDown}
        className={cn('relative h-[64px] touch-none overflow-hidden border-2 bg-stage', trackBorder)}
      >
        <div className="absolute inset-x-2 inset-y-0 flex items-center gap-[3px]">
          {bars.map((value, index) => (
            <span
              key={index}
              className="min-w-[2px] flex-1 rounded-full bg-white/20"
              style={{ height: `${Math.max(5, Math.round(value * 100))}%` }}
            />
          ))}
        </div>
        <div
          className="absolute inset-y-0 bg-lime/10"
          style={{ left: `${startPct}%`, width: `${selectedPct}%` }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{ clipPath: `inset(0 ${100 - endPct}% 0 ${startPct}%)` }}
        >
          <div className="absolute inset-x-2 inset-y-0 flex items-center gap-[3px]">
            {bars.map((value, index) => (
              <span
                key={index}
                className={cn('min-w-[2px] flex-1 rounded-full', accentClass)}
                style={{
                  height: `${Math.max(5, Math.round(value * 100))}%`,
                  opacity: 0.55 + value * 0.45,
                }}
              />
            ))}
          </div>
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 border-x-2 border-white/15"
          style={{ left: `${startPct}%`, width: `${selectedPct}%` }}
          aria-hidden="true"
        />
        <div
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={`${label}: start`}
          aria-valuemin={0}
          aria-valuemax={Math.round(safeDuration * 10) / 10}
          aria-valuenow={Math.round(value.start * 10) / 10}
          aria-valuetext={formatClock(value.start, true)}
          onKeyDown={(event) => onKey('start', event)}
          onPointerDown={(event) => {
            event.stopPropagation()
            beginDrag('start', event)
          }}
          className="absolute top-1/2 z-10 -ml-3 flex h-11 w-6 -translate-y-1/2 cursor-ew-resize items-center justify-center"
          style={{ left: `${startPct}%` }}
        >
          <span className="flex h-9 w-4 items-center justify-center rounded-full border-2 border-ink bg-paper shadow-[2px_2px_0_0_#000]">
            <span className="h-3.5 w-[3px] rounded-full bg-ink/35" />
          </span>
        </div>
        <div
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={`${label}: end`}
          aria-valuemin={0}
          aria-valuemax={Math.round(safeDuration * 10) / 10}
          aria-valuenow={Math.round(value.end * 10) / 10}
          aria-valuetext={formatClock(value.end, true)}
          onKeyDown={(event) => onKey('end', event)}
          onPointerDown={(event) => {
            event.stopPropagation()
            beginDrag('end', event)
          }}
          className="absolute top-1/2 z-10 -ml-3 flex h-11 w-6 -translate-y-1/2 cursor-ew-resize items-center justify-center"
          style={{ left: `${endPct}%` }}
        >
          <span className="flex h-9 w-4 items-center justify-center rounded-full border-2 border-ink bg-paper shadow-[2px_2px_0_0_#000]">
            <span className="h-3.5 w-[3px] rounded-full bg-ink/35" />
          </span>
        </div>
      </div>
      <div className={cn('mt-1 flex justify-between font-mono text-[0.58rem] uppercase tracking-wider', mutedText)}>
        <span>0:00</span>
        <span>{formatClock(duration, true)}</span>
      </div>
    </div>
  )
}
