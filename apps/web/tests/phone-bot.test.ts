import { describe, expect, it } from 'vitest'
import { normalizePhoneBotConfig } from '../src/lib/phone-bot'

describe('phone bot config', () => {
  it('adds https and removes a trailing slash', () => {
    expect(normalizePhoneBotConfig({ url: 'bot.example.com/', token: ' abc ' })).toEqual({
      url: 'https://bot.example.com',
      token: 'abc',
    })
  })

  it('allows http only on localhost', () => {
    expect(normalizePhoneBotConfig({ url: 'http://127.0.0.1:8787', token: 't' }).url).toBe('http://127.0.0.1:8787')
    expect(() => normalizePhoneBotConfig({ url: 'http://bot.example.com', token: 't' })).toThrow(/HTTPS/)
  })

  it('requires a URL and token', () => {
    expect(() => normalizePhoneBotConfig({ url: '', token: 't' })).toThrow(/URL/)
    expect(() => normalizePhoneBotConfig({ url: 'https://bot.example.com', token: ' ' })).toThrow(/token/)
  })

  it('keeps an optional destination', () => {
    expect(normalizePhoneBotConfig({ url: 'https://bot.example.com', token: 't', to: ' 212600000000 ' }).to).toBe('212600000000')
  })
})
