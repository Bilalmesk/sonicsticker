import { describe, expect, it } from 'vitest'
import { clampCropView, cropRectFor, DEFAULT_CROP_VIEW } from '../src/lib/crop'

describe('crop geometry', () => {
  it('takes the centre square of a landscape at 1x', () => {
    const crop = cropRectFor(1920, 1080, DEFAULT_CROP_VIEW)
    expect(crop.size).toBe(1080)
    expect(crop.x).toBe(420)
    expect(crop.y).toBe(0)
  })

  it('takes the centre square of a portrait at 1x', () => {
    const crop = cropRectFor(1080, 1920, DEFAULT_CROP_VIEW)
    expect(crop.size).toBe(1080)
    expect(crop.x).toBe(0)
    expect(crop.y).toBe(420)
  })

  it('shrinks the crop when zoomed', () => {
    const crop = cropRectFor(1920, 1080, { zoom: 2, cx: 0.5, cy: 0.5 })
    expect(crop).toEqual({ x: 690, y: 270, size: 540 })
  })

  it('pans to the edges without leaving the source', () => {
    expect(cropRectFor(1920, 1080, { zoom: 1, cx: 0, cy: 0.5 }).x).toBe(0)
    expect(cropRectFor(1920, 1080, { zoom: 1, cx: 1, cy: 0.5 }).x).toBe(840)
    expect(cropRectFor(1920, 1080, { zoom: 2, cx: 9, cy: -9 })).toEqual({ x: 1380, y: 0, size: 540 })
  })

  it('clamps zoom and handles a zero-sized source', () => {
    const view = clampCropView({ zoom: 99, cx: 0.5, cy: 0.5 }, 1920, 1080)
    expect(view.zoom).toBe(4)
    expect(clampCropView({ zoom: 0, cx: 0.5, cy: 0.5 }, 1920, 1080).zoom).toBe(1)
    expect(cropRectFor(0, 0, DEFAULT_CROP_VIEW)).toEqual({ x: 0, y: 0, size: 1 })
  })
})
