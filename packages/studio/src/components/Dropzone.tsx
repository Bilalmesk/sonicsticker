import { UploadCloud } from 'lucide-react'
import { useRef, useState } from 'react'
import { cn } from '../lib/cn'
import { Spinner } from './common'

export function Dropzone({
  onFile,
  accept,
  busy = false,
  compact = false,
  onStage = false,
  title = 'Drop a clip, GIF or photo',
  hint = 'MP4, WebM, MOV, GIF, PNG, JPG or WebP · up to 30 s',
}: {
  onFile: (file: File) => void
  accept: string
  busy?: boolean
  compact?: boolean
  onStage?: boolean
  title?: string
  hint?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const pick = (files: FileList | null) => {
    const file = files?.[0]
    if (file) onFile(file)
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        if (!busy) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        if (!busy) pick(event.dataTransfer.files)
      }}
      className={cn(
        'relative flex flex-col items-center justify-center border-2 border-dashed text-center transition',
        compact ? 'px-4 py-7' : 'px-6 py-12',
        onStage ? 'border-white/20 bg-white/[0.04]' : 'border-ink/35 bg-surface-2/35',
        dragging && 'border-lime bg-lime/15',
        busy && 'opacity-70',
      )}
      data-busy={busy}
    >
        <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        data-testid="dropzone-input"
        onChange={(event) => {
          pick(event.target.files)
          event.target.value = ''
        }}
        tabIndex={-1}
        aria-hidden="true"
      />
      <span
        className={cn(
          'mb-3 flex items-center justify-center rounded-full border-2 border-ink bg-lime text-lime-ink',
          compact ? 'h-10 w-10' : 'h-14 w-14',
        )}
        aria-hidden="true"
      >
        {busy ? <Spinner className="h-5 w-5" /> : <UploadCloud className={compact ? 'h-5 w-5' : 'h-6 w-6'} strokeWidth={2.2} />}
      </span>
      <p className={cn('font-display font-semibold tracking-[-0.02em]', compact ? 'text-[0.95rem]' : 'text-lg', onStage ? 'text-stage-ink' : 'text-ink')}>
        {busy ? 'Reading your file…' : title}
      </p>
      <p className={cn('mt-1 max-w-[34ch] text-[0.72rem] leading-snug', onStage ? 'text-white/45' : 'text-muted')}>
        {busy ? 'This stays on your device.' : hint}
      </p>
      <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className={cn('btn btn-sm mt-4', onStage && 'border-white/40 bg-paper text-ink')}>
        Browse files
      </button>
      <span className={cn('mt-3 font-mono text-[0.58rem] uppercase tracking-[0.14em]', onStage ? 'text-white/35' : 'text-muted')}>or drag & drop</span>
    </div>
  )
}
