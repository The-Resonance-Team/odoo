// RFC 6455 framing for the bus websocket, which the API serves on the raw
// socket of a node:http upgrade. Odoo 20 implements the same protocol by hand
// (odoo-old/addons/bus/websocket.py); this is the rewrite's minimal version:
// no extensions, no compression, client frames must be masked.

import { createHash } from 'node:crypto';

/** The RFC 6455 handshake GUID. */
const HANDSHAKE_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

/** Odoo's Websocket.MESSAGE_MAX_SIZE: one message, fragmented or not. */
export const MAX_MESSAGE_SIZE = 2 ** 20;

export const Opcode = {
  Continuation: 0x0,
  Text: 0x1,
  Binary: 0x2,
  Close: 0x8,
  Ping: 0x9,
  Pong: 0xa,
} as const;

/** A frame-level violation; closeCode is the RFC 6455 code to answer with. */
export class WebSocketProtocolError extends Error {
  readonly closeCode: number;

  constructor(message: string, closeCode = 1002) {
    super(message);
    this.name = 'WebSocketProtocolError';
    this.closeCode = closeCode;
  }
}

export interface Frame {
  readonly fin: boolean;
  readonly opcode: number;
  readonly payload: Uint8Array;
}

/** Sec-WebSocket-Accept for a client's Sec-WebSocket-Key. */
export function handshakeAccept(key: string): string {
  return createHash('sha1')
    .update(key + HANDSHAKE_GUID)
    .digest('base64');
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((length, part) => length + part.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

/** One unmasked (server-to-client) frame. */
export function encodeFrame(opcode: number, payload: Uint8Array, fin = true): Uint8Array {
  const headerLength = payload.length < 126 ? 2 : payload.length < 65536 ? 4 : 10;
  const frame = new Uint8Array(headerLength + payload.length);
  frame[0] = (fin ? 0x80 : 0) | opcode;
  if (payload.length < 126) {
    frame[1] = payload.length;
  } else if (payload.length < 65536) {
    frame[1] = 126;
    frame[2] = payload.length >> 8;
    frame[3] = payload.length & 0xff;
  } else {
    frame[1] = 127;
    new DataView(frame.buffer).setBigUint64(2, BigInt(payload.length));
  }
  frame.set(payload, headerLength);
  return frame;
}

const encoder = new TextEncoder();

export function encodeTextFrame(text: string): Uint8Array {
  return encodeFrame(Opcode.Text, encoder.encode(text));
}

/** A close frame: the code, then the UTF-8 reason (at most 123 reason bytes). */
export function encodeCloseFrame(code = 1000, reason = ''): Uint8Array {
  const reasonBytes = encoder.encode(reason).subarray(0, 123);
  const payload = new Uint8Array(2 + reasonBytes.length);
  new DataView(payload.buffer).setUint16(0, code);
  payload.set(reasonBytes, 2);
  return encodeFrame(Opcode.Close, payload);
}

export function encodePongFrame(payload: Uint8Array): Uint8Array {
  return encodeFrame(Opcode.Pong, payload);
}

/** Incremental parser: push socket chunks, get every complete frame. */
export class FrameReader {
  private buffer: Uint8Array<ArrayBufferLike> = new Uint8Array(0);

  push(chunk: Uint8Array): Frame[] {
    this.buffer = this.buffer.length === 0 ? new Uint8Array(chunk) : concat([this.buffer, chunk]);
    const frames: Frame[] = [];
    for (let frame = this.readFrame(); frame !== undefined; frame = this.readFrame()) {
      frames.push(frame);
    }
    return frames;
  }

  private readFrame(): Frame | undefined {
    const bytes = this.buffer;
    if (bytes.length < 2) return undefined;
    if ((bytes[0] & 0x70) !== 0) throw new WebSocketProtocolError('Reserved bits must be zero');
    const fin = (bytes[0] & 0x80) !== 0;
    const opcode = bytes[0] & 0x0f;
    const masked = (bytes[1] & 0x80) !== 0;
    if (!masked) throw new WebSocketProtocolError('Client frames must be masked');
    let length = bytes[1] & 0x7f;
    let offset = 2;
    if (length === 126) {
      if (bytes.length < 4) return undefined;
      length = (bytes[2] << 8) | bytes[3];
      offset = 4;
    } else if (length === 127) {
      if (bytes.length < 10) return undefined;
      const long = new DataView(bytes.buffer, bytes.byteOffset + 2, 8).getBigUint64(0);
      if (long > BigInt(MAX_MESSAGE_SIZE)) {
        throw new WebSocketProtocolError('Frame too large', 1009);
      }
      length = Number(long);
      offset = 10;
    }
    if (opcode >= 0x8 && (!fin || length > 125)) {
      throw new WebSocketProtocolError('Invalid control frame');
    }
    if (length > MAX_MESSAGE_SIZE) throw new WebSocketProtocolError('Frame too large', 1009);
    if (bytes.length < offset + 4 + length) return undefined;
    const mask = bytes.subarray(offset, offset + 4);
    const payload = bytes.slice(offset + 4, offset + 4 + length);
    for (let index = 0; index < payload.length; index += 1) {
      payload[index] ^= mask[index & 3];
    }
    this.buffer = bytes.slice(offset + 4 + length);
    return { fin, opcode, payload };
  }
}
