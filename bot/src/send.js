'use strict';

const crypto = require('node:crypto');
const {
  generateWAMessageFromContent,
  prepareWAMessageMedia,
  proto,
} = require('@whiskeysockets/baileys');
const { attachAudio } = require('./sticker-audio-patch');
const { parseRawFields, findBytesField } = require('./protobuf');

const AUDIO_MIMETYPE = 'audio/ogg; codecs=opus';
const MESSAGE_STICKER_FIELD = 26;
const STICKER_AUDIO_FIELD = 26;

/** Checks that the encoded Message really carries the audio inside its sticker. */
function embeddedAudioSize(encodedMessage) {
  const sticker = findBytesField(parseRawFields(encodedMessage), MESSAGE_STICKER_FIELD);
  if (!sticker) return null;
  const audio = findBytesField(parseRawFields(sticker.payload), STICKER_AUDIO_FIELD);
  return audio ? audio.length : null;
}

/** Reads the sound-sha256 WhatsApp stores in the WebP EXIF payload. */
function soundShaFromWebp(webp) {
  const text = Buffer.from(webp).toString('latin1');
  const match = text.match(/"sound-sha256":"([^"]+)"/);
  return match ? match[1] : null;
}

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

  const webpSound = soundShaFromWebp(webp);
  const audioSound = crypto.createHash('sha256').update(audio).digest('base64');
  console.log(
    `[send] sticker metadata sound-sha256 ${
      webpSound === audioSound
        ? 'matches the audio'
        : `MISMATCH (webp=${webpSound ?? 'missing'} audio=${audioSound})`
    }`,
  );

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
      // The audio is uploaded as normal audio, not a voice note. Marking it
      // ptt=true makes clients look for a PTT entry and ignore the sticker sound.
      ptt: false,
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
  const encoded = Buffer.from(proto.Message.encode(message.message).finish());
  const audioSize = embeddedAudioSize(encoded);
  console.log(
    `[send] sticker audio ${audioSize !== null ? `embedded (${audioSize} bytes)` : 'MISSING'} · audioMessage ${audioMessage.length} bytes`,
  );
  await sock.relayMessage(chatJid, message.message, { messageId: message.key.id });
  return { id: message.key.id, chat: chatJid };
}

module.exports = { sendSoundSticker, AUDIO_MIMETYPE, embeddedAudioSize };
