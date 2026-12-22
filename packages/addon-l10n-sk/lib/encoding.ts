// Byte primitives of the PAY by square QR code, ported from what the Odoo 20
// implementation relies on: binascii.crc32 and base64.b32hexencode
// (l10n_sk/models/res_bank.py:26-45).

/** CRC-32/ISO-HDLC (the polynomial of zlib and binascii.crc32), unsigned. */
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// RFC 4648 base32hex: the extended-hex alphabet, most significant bits first.
const BASE32HEX_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUV';
const BASE32HEX_VALUES: ReadonlyMap<string, number> = new Map(
  [...BASE32HEX_ALPHABET].map((char, index) => [char, index]),
);

/** base64.b32hexencode: uppercase, padded with '=' to a multiple of 8. */
export function base32hexEncode(data: Uint8Array): string {
  let output = '';
  let buffer = 0;
  let bits = 0;
  for (const byte of data) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      output += BASE32HEX_ALPHABET[(buffer >>> bits) & 0x1f];
    }
  }
  if (bits > 0) output += BASE32HEX_ALPHABET[(buffer << (5 - bits)) & 0x1f];
  while (output.length % 8 !== 0) output += '=';
  return output;
}

/**
 * base64.b32hexdecode. Padding is optional (Odoo strips it), lowercase is
 * accepted (Python's casefold), and invalid characters throw.
 */
export function base32hexDecode(text: string): Uint8Array {
  const clean = text.replace(/=+$/, '').toUpperCase();
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of clean) {
    const value = BASE32HEX_VALUES.get(char);
    if (value === undefined) throw new Error(`invalid base32hex character: ${char}`);
    buffer = (buffer << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >>> bits) & 0xff);
    }
  }
  return Uint8Array.from(bytes);
}

export function concatBytes(...parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
