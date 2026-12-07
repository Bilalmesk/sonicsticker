'use strict';

const {
  generateWAMessageFromContent,
  prepareWAMessageMedia,
  proto,
} = require('@whiskeysockets/baileys');
const { attachAudio } = require('./sticker-audio-patch');

const AUDIO_MIMETYPE = 'audio/ogg; codecs=opus';

/**
 * Uploads the Ogg audio and the WebP sticker, then relays a sticker message
 * carrying the audio in field 26.
 *
 * @param {any} sock A connected Baileys socket.
 * @param {string} chatJid Destination JID.
 * @param {{ webp: Buffer, audio: Buffer, seconds: number, side: number }} media
 */
async function sendSoundSticker(sock, chatJid, { webp, audio, seconds, side }) {
  if (!sock?.waUploadToServer) throw new Error('WhatsApp is not connected.');
  if (!sock?.user?.id) throw new Error('WhatsApp has not finished linking.');

  const uploadedAudio = await prepareWAMessageMedia(
    { audio, mimetype: AUDIO_MIMETYPE, seconds: Math.max(1, Math.round(seconds)) },
    { upload: sock.waUploadToServer },
  );
  const uploadedSticker = await prepareWAMessageMedia(
    { sticker: webp, isAnimated: true },
    { upload: sock.waUploadToServer },
  );

  const audioFields = uploadedAudio.audioMessage;
  const audioMessage = proto.Message.AudioMessage.encode(
    proto.Message.AudioMessage.create({
      url: audioFields.url,
      mimetype: AUDIO_MIMETYPE,
      fileSha256: audioFields.fileSha256,
      fileLength: audioFields.fileLength,
      seconds: Math.max(1, Math.round(seconds)),
      ptt: true,
      mediaKey: audioFields.mediaKey,
      fileEncSha256: audioFields.fileEncSha256,
      directPath: audioFields.directPath,
      mediaKeyTimestamp: audioFields.mediaKeyTimestamp || Math.floor(Date.now() / 1000),
    }),
  ).finish();

  const sticker = uploadedSticker.stickerMessage;
  sticker.isAnimated = true;
  sticker.width = side;
  sticker.height = side;

  attachAudio(sticker.fileSha256, audioMessage);

  const message = generateWAMessageFromContent(
    chatJid,
    { stickerMessage: sticker },
    { userJid: sock.user.id },
  );
  await sock.relayMessage(chatJid, message.message, { messageId: message.key.id });
  return { id: message.key.id, chat: chatJid };
}

module.exports = { sendSoundSticker, AUDIO_MIMETYPE };
