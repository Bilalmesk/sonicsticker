import { describe, expect, it } from 'vitest'
import { isFatalSendError, sendErrorMessage } from '../src/lib/send-errors'

describe('send errors', () => {
  it('turns WhatsApp module changes into an update message', () => {
    expect(sendErrorMessage('whatsapp-changed')).toContain('update')
    expect(isFatalSendError('whatsapp-changed')).toBe(true)
  })

  it('explains a missing extension', () => {
    expect(sendErrorMessage('extension-missing')).toContain('extension')
    expect(isFatalSendError('extension-missing')).toBe(true)
  })

  it('uses the detail for unknown failures', () => {
    expect(sendErrorMessage('unknown', 'the socket closed')).toBe('the socket closed')
    expect(sendErrorMessage(undefined)).toContain('Something went wrong')
  })
})
