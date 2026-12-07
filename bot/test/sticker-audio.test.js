'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { proto, generateWAMessageFromContent } = require('@whiskeysockets/baileys');
const { installStickerAudioPatch, attachAudio } = require('../src/sticker-audio-patch');
const { embeddedAudioSize } = require('../src/send');

installStickerAudioPatch(proto);

function messageWithSticker(fileSha256, audio) {
  if (audio) attachAudio(fileSha256, audio);
  const sticker = proto.Message.StickerMessage.create({
    fileSha256,
    isAnimated: true,
    width: 512,
    height: 512,
  });
  const message = generateWAMessageFromContent(
    '123@s.whatsapp.net',
    { stickerMessage: sticker },
    { userJid: '999@s.whatsapp.net' },
  );
  return Buffer.from(proto.Message.encode(message.message).finish());
}

test('embeds the audio inside StickerMessage field 26', () => {
  const fileSha256 = Buffer.from([1, 2, 3, 4, 5]);
  const audio = Buffer.from([9, 8, 7, 6, 5, 4]);
  const encoded = messageWithSticker(fileSha256, audio);
  assert.equal(embeddedAudioSize(encoded), audio.length);
});

test('leaves an ordinary sticker untouched', () => {
  const encoded = messageWithSticker(Buffer.from([6, 7, 8, 9]), null);
  assert.equal(embeddedAudioSize(encoded), null);
});
