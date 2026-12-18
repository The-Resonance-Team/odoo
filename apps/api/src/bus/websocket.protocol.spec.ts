import { describe, expect, test } from 'bun:test';

import {
  FrameReader,
  Opcode,
  WebSocketProtocolError,
  encodeTextFrame,
  handshakeAccept,
} from './websocket.protocol';

function maskedFrame(opcode: number, payload: Uint8Array, fin = true): Uint8Array {
  const mask = new Uint8Array([0x37, 0xfa, 0x21, 0x3d]);
  const extended = payload.length >= 126;
  const headerLength = extended ? 4 : 2;
  const frame = new Uint8Array(headerLength + 4 + payload.length);
  frame[0] = (fin ? 0x80 : 0) | opcode;
  if (extended) {
    frame[1] = 0x80 | 126;
    frame[2] = payload.length >> 8;
    frame[3] = payload.length & 0xff;
  } else {
    frame[1] = 0x80 | payload.length;
  }
  frame.set(mask, headerLength);
  for (let index = 0; index < payload.length; index += 1) {
    frame[headerLength + 4 + index] = payload[index] ^ mask[index & 3];
  }
  return frame;
}

const encoder = new TextEncoder();

describe('handshakeAccept', () => {
  test('matches the RFC 6455 example', () => {
    expect(handshakeAccept('dGhlIHNhbXBsZSBub25jZQ==')).toBe('s3pPLMBiTxaQ9kYGzzhZRbK+xOo=');
  });
});

describe('encodeTextFrame', () => {
  test('is one unmasked FIN text frame', () => {
    const frame = encodeTextFrame('hi');
    expect([...frame]).toEqual([0x81, 0x02, 0x68, 0x69]);
  });
});

describe('FrameReader', () => {
  test('reassembles a frame split across chunks', () => {
    const reader = new FrameReader();
    const frame = maskedFrame(Opcode.Text, encoder.encode('hello'));
    expect(reader.push(frame.subarray(0, 3))).toEqual([]);
    const [parsed] = reader.push(frame.subarray(3));
    expect(parsed.opcode).toBe(Opcode.Text);
    expect(new TextDecoder().decode(parsed.payload)).toBe('hello');
  });

  test('parses several frames and the 16-bit length', () => {
    const reader = new FrameReader();
    const long = new Uint8Array(200).fill(0x61);
    const frames = reader.push(
      new Uint8Array([
        ...maskedFrame(Opcode.Text, encoder.encode('a')),
        ...maskedFrame(Opcode.Text, long),
      ]),
    );
    expect(frames).toHaveLength(2);
    expect(frames[1].payload).toHaveLength(200);
  });

  test('rejects unmasked frames, reserved bits and oversized control frames', () => {
    const reader = new FrameReader();
    expect(() => reader.push(new Uint8Array([0x81, 0x01, 0x61]))).toThrow(WebSocketProtocolError);
    const reserved = maskedFrame(Opcode.Text, encoder.encode('a'));
    reserved[0] |= 0x40;
    expect(() => new FrameReader().push(reserved)).toThrow('Reserved bits must be zero');
    const ping = maskedFrame(Opcode.Ping, new Uint8Array(126));
    expect(() => new FrameReader().push(ping)).toThrow('Invalid control frame');
  });
});
