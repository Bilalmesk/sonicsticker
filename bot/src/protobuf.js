'use strict';

/**
 * Schema-less protobuf reader.
 *
 * Baileys' generated schema silently drops fields it does not know, such as the
 * audio embedded in a sound sticker (field 26 of StickerMessage). This walks the
 * raw wire format so we can verify an outgoing message before it is relayed.
 *
 * Adapted from whatsapp-sound-sticker-bot (MIT) by Ismael Barrionuevo.
 */

const WIRE = Object.freeze({ VARINT: 0, FIXED64: 1, BYTES: 2, FIXED32: 5 });

function readVarint(buffer, position) {
  let result = 0n;
  let shift = 0n;
  for (;;) {
    const byte = buffer[position++];
    if (byte === undefined) throw new Error('unexpected end of buffer');
    result |= BigInt(byte & 0x7f) << shift;
    if (!(byte & 0x80)) return [result, position];
    shift += 7n;
  }
}

function parseRawFields(buffer) {
  const fields = [];
  let position = 0;
  while (position < buffer.length) {
    let tag;
    [tag, position] = readVarint(buffer, position);
    const field = Number(tag >> 3n);
    const wire = Number(tag & 7n);
    if (field === 0) throw new Error('invalid field number 0');

    if (wire === WIRE.VARINT) {
      let value;
      [value, position] = readVarint(buffer, position);
      fields.push({ field, type: 'varint', value: value.toString() });
    } else if (wire === WIRE.FIXED64 || wire === WIRE.FIXED32) {
      const size = wire === WIRE.FIXED64 ? 8 : 4;
      if (position + size > buffer.length) throw new Error('unexpected end of buffer');
      fields.push({ field, type: wire === WIRE.FIXED64 ? 'fixed64' : 'fixed32' });
      position += size;
    } else if (wire === WIRE.BYTES) {
      let length;
      [length, position] = readVarint(buffer, position);
      const size = Number(length);
      if (position + size > buffer.length) throw new Error('unexpected end of buffer');
      fields.push({ field, type: 'bytes', length: size, payload: buffer.subarray(position, position + size) });
      position += size;
    } else {
      throw new Error(`unsupported wire type ${wire}`);
    }
  }
  return fields;
}

function findBytesField(fields, number) {
  return fields.find((field) => field.field === number && field.type === 'bytes');
}

module.exports = { parseRawFields, findBytesField };
