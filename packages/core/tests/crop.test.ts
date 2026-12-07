import { describe, expect, it } from 'vitest'
import { clampCrop } from '../src/media/frames'

describe('clampCrop', () => {
  it('centres nothing and keeps a landscape square in bounds', () => {
    expect(clampCrop({ x: 420, y: 0, size: 1080 }, 1920, 1080)).toEqual({ x: 420, y: 0, size: 1080 })
  })

  it('clamps a crop that runs off the edge', () => {
    expect(clampCrop({ x: -40, y: 90, size: 1080 }, 1920, 1080)).toEqual({ x: 0, y: 0, size: 1080 })
    expect(clampCrop({ x: 1800, y: 0, size: 1080 }, 1920, 1080)).toEqual({ x: 840, y: 0, size: 1080 })
  })

  it('caps the square at the short side and floors it at one pixel', () => {
    expect(clampCrop({ x: 10, y: 10, size: 4000 }, 1920, 1080)).toEqual({ x: 10, y: 0, size: 1080 })
    expect(clampCrop({ x: 10, y: 10, size: 0 }, 1920, 1080)).toEqual({ x: 10, y: 10, size: 1 })
  })
})
