'use strict';

/**
 * Sound stickers on the wire: a normal StickerMessage with an AudioMessage in
 * protobuf field 26. Baileys' generated schema has no such field, so we append
 * the pre-encoded audio bytes to StickerMessage.encode.
 *
 * Adapted from whatsapp-sound-sticker-bot (MIT) by Ismael Barrionuevo.
 */

const STICKER_AUDIO_FIELD = 26;
const STICKER_AUDIO_TAG = (STICKER_AUDIO_FIELD << 3) | 2;
const PATCHED = Symbol.for('sonicsticker-bot.encode-patched');
const TTL_MS = 60 * 60 * 1000;

/** fileSha256 (base64) -> { bytes, expiresAt } */
const pendingAudio = new Map();

const keyOf = (fileSha256) => Buffer.from(fileSha256).toString('base64');

function attachAudio(fileSha256, audioMessageBytes) {
  pendingAudio.set(keyOf(fileSha256), { bytes: audioMessageBytes, expiresAt: Date.now() + TTL_MS });
}

function cleanup() {
  const now = Date.now();
  for (const [key, entry] of pendingAudio) if (entry.expiresAt <= now) pendingAudio.delete(key);
}
setInterval(cleanup, 60_000).unref();

function installStickerAudioPatch(proto) {
  const StickerMessage = proto.Message.StickerMessage;
  if (StickerMessage.encode[PATCHED]) return;

  const originalEncode = StickerMessage.encode;
  const patchedEncode = function (message, writer) {
    const result = originalEncode.call(this, message, writer);
    try {
      if (message && message.fileSha256) {
        const key = keyOf(message.fileSha256);
        const entry = pendingAudio.get(key);
        if (entry && entry.expiresAt > Date.now()) result.uint32(STICKER_AUDIO_TAG).bytes(entry.bytes);
        else if (entry) pendingAudio.delete(key);
      }
    } catch {
      // A broken attachment should not break an ordinary sticker send.
    }
    return result;
  };
  patchedEncode[PATCHED] = true;
  StickerMessage.encode = patchedEncode;
}

module.exports = { STICKER_AUDIO_FIELD, attachAudio, installStickerAudioPatch };
