import { describe, expect, it } from 'vitest'
import { formatBytes, formatClock, formatRelative, slugify } from '../src/lib/format'
import { friendlyStickerError } from '../src/hooks/useStudio'
import { StickerError } from '@sonicsticker/core'

describe('format helpers', () => {
  it('formats clocks with and without tenths', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(9.99)).toBe('0:09')
    expect(formatClock(9.99, true)).toBe('0:09.9')
    expect(formatClock(61.2, true)).toBe('1:01.2')
  })

  it('formats byte sizes', () => {
    expect(formatBytes(0)).toBe('0 KB')
    expect(formatBytes(999)).toBe('999 B')
    expect(formatBytes(500_000)).toBe('500 KB')
    expect(formatBytes(1_240_000)).toBe('1.2 MB')
  })

  it('slugifies a pack name', () => {
    expect(slugify('My Reactions!')).toBe('my-reactions')
    expect(slugify('   ')).toBe('sound-sticker')
    expect(slugify('Été à Casablanca')).toBe('ete-a-casablanca')
  })

  it('describes relative time', () => {
    expect(formatRelative(Date.now())).toBe('just now')
    expect(formatRelative(Date.now() - 3 * 60 * 60 * 1000)).toBe('3 h ago')
  })
})

describe('friendly errors', () => {
  it('explains the sticker size limit', () => {
    expect(friendlyStickerError(new StickerError('too-large'))).toContain('500 KB')
  })

  it('falls back to the message', () => {
    expect(friendlyStickerError(new Error('nope'))).toBe('nope')
  })
})
