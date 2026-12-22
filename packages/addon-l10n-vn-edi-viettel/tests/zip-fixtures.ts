// Minimal ZIP writer used only by the tests, so the reader is exercised on
// real stored/deflated containers. Not part of the package implementation.
import { deflateRawSync } from 'node:zlib';

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function u16(value: number): Uint8Array {
  return new Uint8Array([value & 0xff, (value >>> 8) & 0xff]);
}

function u32(value: number): Uint8Array {
  return new Uint8Array([
    value & 0xff,
    (value >>> 8) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 24) & 0xff,
  ]);
}

export interface ZipInputFile {
  readonly name: string;
  readonly data: Uint8Array;
  /** 0 = stored, 8 = deflated (default). */
  readonly method?: 0 | 8;
}

/** Builds a ZIP archive with local headers, a central directory and an EOCD. */
export function buildZip(files: readonly ZipInputFile[]): Uint8Array {
  const encoder = new TextEncoder();
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const name = encoder.encode(file.name);
    const method = file.method ?? 8;
    const payload = method === 8 ? new Uint8Array(deflateRawSync(file.data)) : file.data;
    const crc = crc32(file.data);
    const local = [
      u32(0x04034b50),
      u16(20),
      u16(0),
      u16(method),
      u16(0),
      u16(0),
      u32(crc),
      u32(payload.length),
      u32(file.data.length),
      u16(name.length),
      u16(0),
      name,
      payload,
    ];
    const localSize = local.reduce((size, chunk) => size + chunk.length, 0);
    centralChunks.push(
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0),
      u16(method),
      u16(0),
      u16(0),
      u32(crc),
      u32(payload.length),
      u32(file.data.length),
      u16(name.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      name,
    );
    localChunks.push(...local);
    offset += localSize;
  }

  const centralOffset = offset;
  const centralSize = centralChunks.reduce((size, chunk) => size + chunk.length, 0);
  const eocd = [
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(files.length),
    u16(files.length),
    u32(centralSize),
    u32(centralOffset),
    u16(0),
  ];
  const all = [...localChunks, ...centralChunks, ...eocd];
  const total = all.reduce((size, chunk) => size + chunk.length, 0);
  const result = new Uint8Array(total);
  let cursor = 0;
  for (const chunk of all) {
    result.set(chunk, cursor);
    cursor += chunk.length;
  }
  return result;
}

/**
 * Overwrites the first central-directory entry's uncompressed size. Used to
 * exercise the 50 MB guard without allocating a 50 MB fixture.
 */
export function patchCentralUncompressedSize(zip: Uint8Array, size: number): Uint8Array {
  const copy = new Uint8Array(zip);
  const view = new DataView(copy.buffer);
  for (let offset = 0; offset < copy.length - 4; offset += 1) {
    if (view.getUint32(offset, true) === 0x02014b50) {
      view.setUint32(offset + 24, size, true);
      return copy;
    }
  }
  throw new Error('no central directory entry found');
}
