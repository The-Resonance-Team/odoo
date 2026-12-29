// Odoo 20 source: odoo-old/addons/printer/models/ir_actions_report.py
//   EPOS_PAPER_WIDTH_DOTS / EPOS_PAPER_WIDTH_CSS_PX :11-12
//   epos_template :14-25
//   thermal_printer_format :28-46
//
// The Odoo implementation uses Pillow (PIL). This port implements the same
// decision and raster pipeline in pure TypeScript so it runs under Bun without
// native image bindings. Structural parity is verified by tests mirroring
// Odoo's test_thermal_printer_format.py; pixel-level dithering may differ from
// Pillow for non-trivial images (unknown, no pixel-golden in Odoo tests).

import { inflateSync } from 'bun';
export type ThermalPrinterFormatOptions = {
  /** Odoo `rotate_landscape` (default: true). */
  rotateLandscape?: boolean;
};

export type DecodedImage = {
  width: number;
  height: number;
  /** RGBA pixels, row-major, 4 bytes per pixel. */
  data: Uint8Array;
};

export type GrayImage = {
  width: number;
  height: number;
  /** Grayscale pixels, row-major, one byte per pixel (0..255). */
  data: Uint8Array;
};

function readU32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

export function decodePng(bytes: Uint8Array): DecodedImage {
  // PNG signature
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== sig[i]) throw new Error('Invalid PNG signature');
  }

  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat: Uint8Array[] = [];

  let offset = 8;
  while (offset < bytes.length) {
    const length = readU32BE(bytes, offset);
    offset += 4;
    const type = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    );
    offset += 4;
    const chunk = bytes.subarray(offset, offset + length);
    offset += length;
    offset += 4; // CRC (unchecked; test inputs are well-formed PIL PNGs)

    if (type === 'IHDR') {
      width = readU32BE(chunk, 0);
      height = readU32BE(chunk, 4);
      bitDepth = chunk[8];
      colorType = chunk[9];
      // chunk[10] compression, chunk[11] filter - only standard values expected
      interlace = chunk[12];
    } else if (type === 'IDAT') {
      idat.push(chunk);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (width <= 0 || height <= 0) throw new Error('Invalid PNG dimensions');
  if (bitDepth !== 8) throw new Error(`Unsupported PNG bit depth: ${bitDepth}`);
  if (interlace !== 0) throw new Error('Interlaced PNG is not supported');

  const channels =
    colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 6 ? 4 : -1;
  if (channels < 0) throw new Error(`Unsupported PNG color type: ${colorType}`);

  const totalIdat = idat.reduce((n, c) => n + c.length, 0);
  const compressed = new Uint8Array(totalIdat);
  let pos = 0;
  for (const c of idat) {
    compressed.set(c, pos);
    pos += c.length;
  }
  const raw = inflateSync(compressed);

  const stride = width * channels;
  const expected = height * (stride + 1);
  if (raw.length < expected) {
    throw new Error(`PNG data truncated: got ${raw.length}, expected ${expected}`);
  }

  const recon = new Uint8Array(height * stride);
  for (let row = 0; row < height; row++) {
    const filter = raw[row * (stride + 1)];
    const inOff = row * (stride + 1) + 1;
    const outOff = row * stride;
    for (let i = 0; i < stride; i++) {
      const x = raw[inOff + i];
      const a = i >= channels ? recon[outOff + i - channels] : 0;
      const b = row > 0 ? recon[outOff - stride + i] : 0;
      const c = row > 0 && i >= channels ? recon[outOff - stride + i - channels] : 0;
      let v = 0;
      switch (filter) {
        case 0:
          v = x;
          break;
        case 1:
          v = (x + a) & 0xff;
          break;
        case 2:
          v = (x + b) & 0xff;
          break;
        case 3:
          v = (x + Math.floor((a + b) / 2)) & 0xff;
          break;
        case 4:
          v = (x + paeth(a, b, c)) & 0xff;
          break;
        default:
          throw new Error(`Unsupported PNG filter: ${filter}`);
      }
      recon[outOff + i] = v;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  for (let p = 0; p < width * height; p++) {
    const src = p * channels;
    const dst = p * 4;
    if (colorType === 0) {
      const g = recon[src];
      rgba[dst] = g;
      rgba[dst + 1] = g;
      rgba[dst + 2] = g;
      rgba[dst + 3] = 255;
    } else if (colorType === 2) {
      rgba[dst] = recon[src];
      rgba[dst + 1] = recon[src + 1];
      rgba[dst + 2] = recon[src + 2];
      rgba[dst + 3] = 255;
    } else if (colorType === 4) {
      const g = recon[src];
      rgba[dst] = g;
      rgba[dst + 1] = g;
      rgba[dst + 2] = g;
      rgba[dst + 3] = recon[src + 1];
    } else {
      rgba[dst] = recon[src];
      rgba[dst + 1] = recon[src + 1];
      rgba[dst + 2] = recon[src + 2];
      rgba[dst + 3] = recon[src + 3];
    }
  }

  return { width, height, data: rgba };
}
