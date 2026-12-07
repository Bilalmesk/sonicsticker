import { describe, expect, it } from 'vitest'
import { versionAtLeast } from '../src/lib/adapter'

describe('extension version gate', () => {
  it('accepts the minimum and newer versions', () => {
    expect(versionAtLeast('0.3.0', '0.3.0')).toBe(true)
    expect(versionAtLeast('0.3.1', '0.3.0')).toBe(true)
    expect(versionAtLeast('0.10.0', '0.9.0')).toBe(true)
    expect(versionAtLeast('1.0.0', '0.3.0')).toBe(true)
  })

  it('rejects older or missing versions', () => {
    expect(versionAtLeast('0.2.9', '0.3.0')).toBe(false)
    expect(versionAtLeast('0.2.0', '0.3.0')).toBe(false)
    expect(versionAtLeast(undefined, '0.3.0')).toBe(false)
  })
})
