import { Minus, Move, Plus, RotateCcw } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import { cn } from '../lib/cn'
import { clamp } from '../lib/format'
import {
  clampCropView,
  cropRectFor,
  DEFAULT_CROP_VIEW,
  MAX_ZOOM,
  MIN_ZOOM,
  type CropView,
} from '../lib/crop'
import type { SourceAsset } from '../types'

export function CropStage({
  source,
  view,
  onViewChange,
  fitWhole,
  videoRef,
  onTimeUpdate,
  playing,
  hasSound,
  onToggleSound,
}: {
  source: SourceAsset
  view: CropView
  onViewChange: (view: CropView) => void
  fitWhole: boolean
  videoRef: RefObject<HTMLVideoElement | null>
  onTimeUpdate: () => void
  playing: boolean
  hasSound: boolean
  onToggleSound: () => void
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ x: number; y: number; view: CropView; size: number; box: number } | null>(null)
  const [box, setBox] = useState(0)
  const [dragging, setDragging] = useState(false)

  useLayoutEffect(() => {
    const element = boxRef.current
    if (!element) return
    const measure = () => setBox(element.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const crop = cropRectFor(source.width, source.height, view)
  const scale = box > 0 ? box / crop.size : 1
  const mediaStyle = fitWhole
    ? undefined
    : {
        width: `${source.width * scale}px`,
        height: `${source.height * scale}px`,
        left: `${-crop.x * scale}px`,
        top: `${-crop.y * scale}px`,
        visibility: box > 0 ? ('visible' as const) : ('hidden' as const),
      }

  const begin = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (fitWhole || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      view,
      size: crop.size,
      box,
    }
    setDragging(true)
    event.preventDefault()
  }

  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.box <= 0) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    const next: CropView = {
      zoom: drag.view.zoom,
      cx: drag.view.cx - (dx * drag.size) / (drag.box * source.width),
      cy: drag.view.cy - (dy * drag.size) / (drag.box * source.height),
    }
    onViewChange(clampCropView(next, source.width, source.height))
  }

  const end = () => {
    dragRef.current = null
    setDragging(false)
  }

  const setZoom = (zoom: number) => {
    onViewChange(clampCropView({ ...view, zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM) }, source.width, source.height))
  }

  const media =
    source.kind === 'video' ? (
      <video
        ref={videoRef}
        src={source.url}
        muted
        autoPlay
        playsInline
        onTimeUpdate={onTimeUpdate}
        onDragStart={(event) => event.preventDefault()}
        style={mediaStyle}
        className={fitWhole ? 'h-full w-full object-contain' : 'absolute max-w-none'}
        aria-label="The video being cropped"
      />
    ) : (
      <img
        src={source.url}
        alt="The picture being cropped"
        draggable={false}
        onDragStart={(event) => event.preventDefault()}
        style={mediaStyle}
        className={fitWhole ? 'h-full w-full object-contain' : 'absolute max-w-none'}
      />
    )

  return (
    <div>
      <div
        ref={boxRef}
        className="checker relative aspect-square overflow-hidden border-2 border-white/20"
        data-testid="crop-stage"
      >
        {fitWhole ? (
          media
        ) : (
          <div
            className={cn('absolute inset-0 touch-none select-none', dragging ? 'cursor-grabbing' : 'cursor-grab')}
            onPointerDown={begin}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            onLostPointerCapture={end}
          >
            {media}
          </div>
        )}

        <span className="pointer-events-none absolute left-2 top-2 border border-ink bg-paper/90 px-1.5 py-0.5 font-mono text-[0.52rem] uppercase tracking-wider text-ink">
          {source.width}×{source.height}
        </span>
        <span className="pointer-events-none absolute right-2 top-2 border border-ink bg-paper/90 px-1.5 py-0.5 font-mono text-[0.52rem] uppercase tracking-wider text-ink">
          {fitWhole ? 'whole image' : '1:1 crop'}
        </span>

        <div className="pointer-events-none absolute inset-3 border border-white/25" aria-hidden="true">
          <span className="absolute inset-y-0 left-1/3 w-px bg-white/15" />
          <span className="absolute inset-y-0 right-1/3 w-px bg-white/15" />
          <span className="absolute inset-x-0 top-1/3 h-px bg-white/15" />
          <span className="absolute inset-x-0 bottom-1/3 h-px bg-white/15" />
          <span className="absolute -left-px -top-px h-5 w-5 border-l-2 border-t-2 border-lime" />
          <span className="absolute -right-px -top-px h-5 w-5 border-r-2 border-t-2 border-lime" />
          <span className="absolute -bottom-px -left-px h-5 w-5 border-b-2 border-l-2 border-lime" />
          <span className="absolute -bottom-px -right-px h-5 w-5 border-b-2 border-r-2 border-lime" />
        </div>

        {hasSound ? (
          <button
            type="button"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onToggleSound}
            className="absolute left-1/2 top-1/2 z-10 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink bg-lime text-lime-ink shadow-[4px_4px_0_0_#000] transition hover:scale-105"
            aria-label={playing ? 'Stop the preview' : 'Play the preview with sound'}
          >
            {playing ? (
              <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="ml-1 h-6 w-6 fill-current" aria-hidden="true">
                <path d="M8 5.5v13l11-6.5z" />
              </svg>
            )}
          </button>
        ) : null}

        <span className="pointer-events-none absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap border border-ink bg-paper/90 px-2 py-1 font-mono text-[0.52rem] uppercase tracking-[0.1em] text-ink">
          <Move className="h-2.5 w-2.5" />
          {fitWhole ? 'whole image' : 'drag to choose the square'}
        </span>
      </div>

      {fitWhole ? (
        <p className="mt-2 border border-white/10 bg-white/[0.03] px-2.5 py-2 text-[0.66rem] leading-snug text-white/50">
          Showing the whole picture. Switch <b className="text-white/75">Frame</b> to <b className="text-white/75">Fill</b> in The look to crop
          a square.
        </p>
      ) : (
        <div className="mt-2 border border-white/10 bg-white/[0.03] px-2.5 py-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[0.55rem] uppercase tracking-[0.12em] text-white/40">Zoom</span>
            <button
              type="button"
              onClick={() => setZoom(view.zoom - 0.25)}
              disabled={view.zoom <= MIN_ZOOM}
              className="flex h-6 w-6 shrink-0 items-center justify-center border border-white/20 bg-white/5 text-white/70 transition hover:border-lime hover:text-lime disabled:opacity-30"
              aria-label="Zoom out"
            >
              <Minus className="h-3 w-3" />
            </button>
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={view.zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="crop-range min-w-0 flex-1"
              aria-label="Crop zoom"
            />
            <button
              type="button"
              onClick={() => setZoom(view.zoom + 0.25)}
              disabled={view.zoom >= MAX_ZOOM}
              className="flex h-6 w-6 shrink-0 items-center justify-center border border-white/20 bg-white/5 text-white/70 transition hover:border-lime hover:text-lime disabled:opacity-30"
              aria-label="Zoom in"
            >
              <Plus className="h-3 w-3" />
            </button>
            <span className="w-8 shrink-0 text-right font-mono text-[0.58rem] tabular-nums text-white/60">{view.zoom.toFixed(1)}×</span>
            <button
              type="button"
              onClick={() => onViewChange(DEFAULT_CROP_VIEW)}
              className="flex h-6 w-6 shrink-0 items-center justify-center border border-white/20 bg-white/5 text-white/50 transition hover:border-lime hover:text-lime"
              aria-label="Reset crop"
              title="Reset crop"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-[0.6rem] leading-snug text-white/35">Drag the picture to reposition · zoom in for a tighter crop</span>
            <span className={cn('shrink-0 font-mono text-[0.54rem] uppercase tracking-[0.1em]', crop.size < 240 ? 'text-coral/80' : 'text-white/35')}>
              {Math.round(crop.size)} px crop
            </span>
          </div>
          {crop.size < 240 ? (
            <p className="mt-1 text-[0.58rem] leading-snug text-coral/80">Small source area — this will look soft at 512 px. Zoom out for a sharper sticker.</p>
          ) : null}
        </div>
      )}
    </div>
  )
}
