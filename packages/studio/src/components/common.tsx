import { AlertTriangle, Check, Info, LoaderCircle, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

export function WaveMark({ className, muted = false }: { className?: string; muted?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn('h-9 w-9', className)}>
      <rect x="1.6" y="1.6" width="44.8" height="44.8" rx="14" className="fill-ink" />
      <rect
        x="1.6"
        y="1.6"
        width="44.8"
        height="44.8"
        rx="14"
        fill="none"
        stroke={muted ? 'rgba(242,238,227,.35)' : 'var(--paper)'}
        strokeOpacity=".28"
        strokeWidth="1.6"
      />
      <path
        d="M9.5 25.2h4.1l2.6-8.8 4.9 17.9 4.4-22 4.6 15.4 2.4-2.5h6"
        fill="none"
        stroke="var(--lime)"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.8"
      />
    </svg>
  )
}

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <WaveMark className={compact ? 'h-7 w-7' : 'h-9 w-9'} />
      <span className="font-display text-[1.12rem] font-semibold tracking-[-0.055em]">
        sonic<span className="text-muted">sticker</span>
      </span>
    </span>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle className={cn('h-4 w-4 animate-spin', className)} aria-hidden="true" />
}

export function Banner({
  tone = 'error',
  children,
  onClose,
}: {
  tone?: 'error' | 'notice' | 'success'
  children: ReactNode
  onClose?: () => void
}) {
  const Icon = tone === 'error' ? AlertTriangle : tone === 'success' ? Check : Info
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 border-2 px-3 py-2.5 text-[0.82rem] leading-snug',
        tone === 'error' && 'border-coral bg-coral/10',
        tone === 'notice' && 'border-line bg-surface-2/60',
        tone === 'success' && 'border-ink bg-lime text-lime-ink',
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {onClose ? (
        <button type="button" onClick={onClose} className="shrink-0 opacity-60 hover:opacity-100" aria-label="Dismiss">
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  )
}

export interface SegmentOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
  disabled?: boolean
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
  ariaLabel,
}: {
  value: T
  options: SegmentOption<T>[]
  onChange: (value: T) => void
  className?: string
  ariaLabel: string
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn('flex gap-1 border-2 border-ink bg-surface-2/60 p-1', className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            'flex min-w-0 flex-1 items-center justify-center gap-1.5 px-2 py-1.5 text-[0.72rem] font-semibold transition',
            value === option.value
              ? 'bg-ink text-paper shadow-[2px_2px_0_0_var(--ink)]'
              : 'text-muted hover:bg-surface hover:text-ink',
            option.disabled && 'cursor-not-allowed opacity-35',
          )}
        >
          {option.icon}
          <span className="truncate">{option.label}</span>
        </button>
      ))}
    </div>
  )
}

export function StepSection({
  step,
  title,
  hint,
  action,
  children,
  last = false,
  complete = false,
}: {
  step: number
  title: string
  hint?: string
  action?: ReactNode
  children: ReactNode
  last?: boolean
  complete?: boolean
}) {
  return (
    <section className={cn('py-4', !last && 'border-b-2 border-line')}>
      <header className="mb-3 flex items-start gap-2.5">
        <span
          className={cn(
            'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-ink font-mono text-[0.62rem] font-bold',
            complete ? 'bg-lime text-lime-ink' : 'bg-surface text-ink',
          )}
          aria-hidden="true"
        >
          {complete ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : step}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[1.02rem] font-semibold leading-tight tracking-[-0.02em]">{title}</h3>
          {hint ? <p className="mt-0.5 text-[0.72rem] leading-snug text-muted">{hint}</p> : null}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}
