export function sendErrorMessage(code?: string, detail?: string): string {
  switch (code) {
    case 'extension-missing':
      return 'The SonicSticker extension is not installed in this browser. Install it, then reload this page.'
    case 'no-tab':
      return 'Open web.whatsapp.com in a tab, sign in, and open the chat you want.'
    case 'not-ready':
      return 'WhatsApp Web is not ready yet. Finish signing in, open a chat, and try again.'
    case 'content-missing':
      return 'The page is open but the SonicSticker bridge is not loaded. Reload WhatsApp Web and try again.'
    case 'no-open-chat':
      return 'Open a chat in WhatsApp Web first, then send. The sticker goes to the open conversation.'
    case 'no-own-chat':
      return 'Could not find your own chat. Open any chat once in WhatsApp Web, then try again.'
    case 'upload-failed':
      return 'WhatsApp did not accept the sound upload. Try a shorter or quieter clip.'
    case 'send-failed':
      return 'WhatsApp refused to send the sticker. Open a chat, check your connection, and try again.'
    case 'whatsapp-changed':
      return 'WhatsApp Web changed its internals. Check for a SonicSticker update, then reload WhatsApp Web.'
    case 'timeout':
      return 'WhatsApp Web took too long to answer. Reload the tab and try again.'
    case 'private':
      return 'Sending is only available on this device.'
    default:
      return detail?.trim() || 'Something went wrong sending the sticker. Try again.'
  }
}

export function isFatalSendError(code?: string): boolean {
  return code === 'whatsapp-changed' || code === 'extension-missing'
}
