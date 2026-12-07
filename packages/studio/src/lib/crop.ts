import { clampCrop, type CropRect } from '@sonicsticker/core'
import { clamp } from './format'

/**
 * The crop is a square viewed through a fixed window. `cx`/`cy` are the centre of that window
 * in normalised source coordinates; `zoom` shrinks the window from the full short side.
 */
export interface CropView {
  zoom: number
  cx: number
  cy: number
}

export const MIN_ZOOM = 1
export const MAX_ZOOM = 4
export const DEFAULT_CROP_VIEW: CropView = { zoom: 1, cx: 0.5, cy: 0.5 }

export function clampCropView(view: CropView, width: number, height: number): CropView {
  if (!(width > 0) || !(height > 0)) return { ...DEFAULT_CROP_VIEW }
  const zoom = clamp(Number.isFinite(view.zoom) ? view.zoom : 1, MIN_ZOOM, MAX_ZOOM)
  const size = Math.min(width, height) / zoom
  const minCx = size / (2 * width)
  const minCy = size / (2 * height)
  return {
    zoom,
    cx: clamp(Number.isFinite(view.cx) ? view.cx : 0.5, minCx, 1 - minCx),
    cy: clamp(Number.isFinite(view.cy) ? view.cy : 0.5, minCy, 1 - minCy),
  }
}

/** The exact square, in source pixels, that will be encoded. */
export function cropRectFor(width: number, height: number, view: CropView): CropRect {
  if (!(width > 0) || !(height > 0)) return { x: 0, y: 0, size: 1 }
  const safe = clampCropView(view, width, height)
  const size = Math.min(width, height) / safe.zoom
  return clampCrop({ x: safe.cx * width - size / 2, y: safe.cy * height - size / 2, size }, width, height)
}

/** The zoom range that still leaves a valid square, for the UI. */
export function zoomLimits(width: number, height: number): { min: number; max: number } {
  const short = Math.min(width, height)
  return { min: MIN_ZOOM, max: short >= 16 ? Math.min(MAX_ZOOM, short / 16) : MIN_ZOOM }
}
