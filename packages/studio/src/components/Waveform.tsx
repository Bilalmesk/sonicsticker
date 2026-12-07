import { cn } from '../lib/cn'

export function WaveformBars({
  peaks,
  bars = 64,
  className,
  color = 'currentColor',
  opacity = 0.5,
}: {
  peaks: number[]
  bars?: number
  className?: string
  color?: string
  opacity?: number
}) {
  const source = peaks.length ? peaks : [0.2, 0.5, 0.3, 0.8, 0.4, 0.6]
  const step = Math.max(1, Math.ceil(source.length / bars))
  const values: number[] = []
  let max = 0
  for (let i = 0; i < source.length; i += step) {
    let value = 0
    for (let j = i; j < Math.min(source.length, i + step); j++) value = Math.max(value, source[j] ?? 0)
    values.push(value)
    if (value > max) max = value
  }
  const normal = max || 1
  return (
    <div className={cn('flex h-8 items-center gap-[2px]', className)} aria-hidden="true">
      {values.map((value, index) => (
        <span
          key={index}
          className="min-w-[2px] flex-1 rounded-full"
          style={{
            height: `${Math.max(7, Math.round((value / normal) * 100))}%`,
            background: color,
            opacity: opacity,
          }}
        />
      ))}
    </div>
  )
}
