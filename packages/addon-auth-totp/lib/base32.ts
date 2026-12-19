// Private base32 codec (RFC 4648) with the semantics of Python's
// base64.b32encode/b32decode as Odoo uses them:
//   models/res_users.py:78,104,190  decode a stored/typed secret, encode a new one
//   models/totp.py:43-56            the decoded secret is the HMAC key
//
// Python's b32decode is case-sensitive (lowercase is rejected unless
// casefold=True, which Odoo never passes), requires the padding to complete a
// multiple of 8 characters, and ignores leftover bits. The codec is an
// implementation detail of the package, not part of its interface.

import { TotpError } from './errors';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Padding a data length (mod 8) requires, from Python's b32decode. */
const REQUIRED_PADDING: Readonly<Record<number, number>> = {
  0: 0,
  2: 6,
  4: 4,
  5: 3,
  7: 1,
};

/** base64.b32encode: 5-bit groups, then '=' up to a multiple of 8 characters. */
export function encodeBase32(bytes: Uint8Array): string {
  let buffer = 0;
  let bits = 0;
  let encoded = '';
  for (const byte of bytes) {
    buffer = ((buffer << 8) | byte) & 0xffffff;
    bits += 8;
    while (bits >= 5) {
      encoded += ALPHABET[(buffer >>> (bits - 5)) & 0x1f];
      bits -= 5;
    }
  }
  if (bits > 0) {
    encoded += ALPHABET[(buffer << (5 - bits)) & 0x1f];
  }
  while (encoded.length % 8 !== 0) {
    encoded += '=';
  }
  return encoded;
}

/** base64.b32decode with casefold=False and map01=None. */
export function decodeBase32(secret: string): Uint8Array {
  let dataEnd = secret.length;
  while (dataEnd > 0 && secret[dataEnd - 1] === '=') {
    dataEnd -= 1;
  }
  const padding = secret.length - dataEnd;
  const requiredPadding = REQUIRED_PADDING[dataEnd % 8];
  if (requiredPadding === undefined || padding !== requiredPadding) {
    throw new TotpError('invalid-secret', 'Incorrect padding');
  }
  const decoded = new Uint8Array(Math.floor((dataEnd * 5) / 8));
  let buffer = 0;
  let bits = 0;
  let index = 0;
  for (let position = 0; position < dataEnd; position += 1) {
    const digit = ALPHABET.indexOf(secret[position]);
    if (digit < 0) {
      throw new TotpError('invalid-secret', 'Non-base32 digit found');
    }
    buffer = ((buffer << 5) | digit) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      decoded[index] = (buffer >>> (bits - 8)) & 0xff;
      index += 1;
      bits -= 8;
    }
  }
  return decoded;
}
