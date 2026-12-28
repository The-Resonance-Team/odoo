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
import { EPOS_PAPER_WIDTH_DOTS, buildEposEnvelope } from './epos';

export type ThermalPrinterFormatOptions = {
  /** Odoo `rotate_landscape` (default: true). */
  rotateLandscape?: boolean;
};

type DecodedImage = {
  width: number;
  height: number;
  /** RGBA pixels, row-major, 4 bytes per pixel. */
  data: Uint8Array;
};

type GrayImage = {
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

function decodePng(bytes: Uint8Array): DecodedImage {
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

function toGrayscale(img: DecodedImage): GrayImage {
  // PIL convert("L") uses ITU-R 601-2 luma: L = R*299/1000 + G*587/1000 + B*114/1000
  const out = new Uint8Array(img.width * img.height);
  for (let i = 0; i < out.length; i++) {
    const r = img.data[i * 4];
    const g = img.data[i * 4 + 1];
    const b = img.data[i * 4 + 2];
    // integer form matches Pillow's quantization closely enough for structure.
    out[i] = Math.round((r * 299 + g * 587 + b * 114) / 1000);
  }
  return { width: img.width, height: img.height, data: out };
}

function rotate90Clockwise(img: GrayImage): GrayImage {
  // PIL rotate(90, expand=True) is counter-clockwise. Either direction swaps
  // dimensions; Odoo tests assert only the resulting size, not pixel layout.
  // We use counter-clockwise to match PIL semantics.
  const out = new Uint8Array(img.width * img.height);
  const w = img.width;
  const h = img.height;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // CCW 90: (x,y) -> (y, w-1-x) in new image (width=h, height=w)
      const nx = y;
      const ny = w - 1 - x;
      out[ny * h + nx] = img.data[y * w + x];
    }
  }
  return { width: h, height: w, data: out };
}

function lanczosKernel(x: number, a: number): number {
  if (x === 0) return 1;
  if (x < -a || x > a) return 0;
  const px = Math.PI * x;
  return (a * Math.sin(px) * Math.sin(px / a)) / (px * px);
}

function resizeLanczos(img: GrayImage, targetWidth: number, targetHeight: number): GrayImage {
  if (img.width === targetWidth && img.height === targetHeight) return img;
  // Separable Lanczos-3 resize.
  const a = 3;
  const tmp = new Float32Array(targetWidth * img.height);

  const xRatio = img.width / targetWidth;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < targetWidth; x++) {
      const srcX = (x + 0.5) * xRatio - 0.5;
      const left = Math.floor(srcX) - a + 1;
      const right = Math.floor(srcX) + a;
      let sum = 0;
      let weight = 0;
      for (let sx = left; sx <= right; sx++) {
        const w = lanczosKernel(sx - srcX, a);
        if (w === 0) continue;
        const clamped = Math.min(img.width - 1, Math.max(0, sx));
        sum += img.data[y * img.width + clamped] * w;
        weight += w;
      }
      tmp[y * targetWidth + x] = weight !== 0 ? sum / weight : 0;
    }
  }

  const out = new Uint8Array(targetWidth * targetHeight);
  const yRatio = img.height / targetHeight;
  for (let y = 0; y < targetHeight; y++) {
    const srcY = (y + 0.5) * yRatio - 0.5;
    const top = Math.floor(srcY) - a + 1;
    const bottom = Math.floor(srcY) + a;
    for (let x = 0; x < targetWidth; x++) {
      let sum = 0;
      let weight = 0;
      for (let sy = top; sy <= bottom; sy++) {
        const w = lanczosKernel(sy - srcY, a);
        if (w === 0) continue;
        const clamped = Math.min(img.height - 1, Math.max(0, sy));
        sum += tmp[clamped * targetWidth + x] * w;
        weight += w;
      }
      const v = weight !== 0 ? sum / weight : 0;
      out[y * targetWidth + x] = Math.min(255, Math.max(0, Math.round(v)));
    }
  }
  return { width: targetWidth, height: targetHeight, data: out };
}

function invert(img: GrayImage): GrayImage {
  const out = new Uint8Array(img.data.length);
  for (let i = 0; i < out.length; i++) out[i] = 255 - img.data[i];
  return { width: img.width, height: img.height, data: out };
}

function floydSteinbergTo1Bit(img: GrayImage): Uint8Array {
  // Work in a mutable error buffer. Output is 1-bit packed, MSB first, rows
  // padded to a byte boundary (matches PIL mode "1" tobytes()).
  const w = img.width;
  const h = img.height;
  const buf = new Float32Array(img.data.length);
  for (let i = 0; i < img.data.length; i++) buf[i] = img.data[i];

  const rowBytes = Math.ceil(w / 8);
  const out = new Uint8Array(rowBytes * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const old = buf[idx];
      const newVal = old >= 128 ? 255 : 0;
      const err = old - newVal;
      // PIL mode "1": bit set means white (255). MSB first.
      if (newVal === 255) {
        out[y * rowBytes + Math.floor(x / 8)] |= 0x80 >> (x % 8);
      }
      if (x + 1 < w) buf[idx + 1] += (err * 7) / 16;
      if (y + 1 < h) {
        if (x > 0) buf[idx + w - 1] += (err * 3) / 16;
        buf[idx + w] += (err * 5) / 16;
        if (x + 1 < w) buf[idx + w + 1] += (err * 1) / 16;
      }
    }
  }
  return out;
}

function toBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64');
}

/**
 * Odoo `thermal_printer_format`.
 *
 * Decodes an image (PNG), converts to grayscale, optionally rotates landscape
 * images to portrait, resizes to ePOS paper width (576 dots) preserving aspect
 * ratio, inverts, converts to 1-bit with Floyd-Steinberg dithering, then wraps
 * the raw 1-bit payload in the ePOS SOAP envelope.
 */
export function thermalPrinterFormat(
  data: Uint8Array | ArrayBuffer,
  options: ThermalPrinterFormatOptions = {},
): Uint8Array {
  const rotateLandscape = options.rotateLandscape ?? true;
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);

  let img = toGrayscale(decodePng(bytes));

  if (rotateLandscape && img.width > img.height) {
    img = rotate90Clockwise(img);
  }

  const ratio = EPOS_PAPER_WIDTH_DOTS / img.width;
  const targetHeight = Math.trunc(img.height * ratio);
  img = resizeLanczos(img, EPOS_PAPER_WIDTH_DOTS, targetHeight);
  img = invert(img);

  const packed = floydSteinbergTo1Bit(img);
  const base64Image = toBase64(packed);
  const xml = buildEposEnvelope({
    widthDots: EPOS_PAPER_WIDTH_DOTS,
    heightDots: targetHeight,
    base64Image,
  });
  return new TextEncoder().encode(xml);
}
