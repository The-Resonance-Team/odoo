import { EPOS_PAPER_WIDTH_DOTS, buildEposEnvelope } from './epos';
import { ThermalPrinterFormatOptions, DecodedImage, GrayImage, decodePng } from './thermal';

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
