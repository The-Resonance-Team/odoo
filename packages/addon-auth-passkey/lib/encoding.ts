// Base64URL and UTF-8 helpers used across the passkey port.
//
// Sources (pinned odoo-old 20.0 checkout, commit 67611077d3ee):
// - addons/auth_passkey/_vendor/webauthn/helpers/base64url_to_bytes.py:4-12
// - addons/auth_passkey/_vendor/webauthn/helpers/bytes_to_base64url.py:4-8
// - addons/auth_passkey/mobile_utils.py:13-14 (hex fingerprint decoding)

const BASE64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const BASE64URL_VALUES: ReadonlyMap<string, number> = new Map(
  [...BASE64URL_ALPHABET].map((char, index) => [char, index]),
);

/** Python's str.encode(): UTF-8 bytes of a string. */
export function utf8Encode(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

/** Python's bytes.decode(): the UTF-8 text of bytes; invalid input throws. */
export function utf8Decode(value: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(value);
}

/** bytes_to_base64url (bytes_to_base64url.py:4-8): URL-safe Base64, no padding. */
export function bytesToBase64url(value: Uint8Array): string {
  return encodeBase64(value).replace(/=+$/, '');
}

/** base64.urlsafe_b64encode without the rstrip: URL-safe Base64 with padding. */
export function bytesToBase64urlPadded(value: Uint8Array): string {
  return encodeBase64(value);
}

/**
 * base64url_to_bytes (base64url_to_bytes.py:4-12): Python's
 * urlsafe_b64decode, which ignores characters outside the alphabet and
 * tolerates missing or extra padding (Odoo appends "===").
 */
export function base64urlToBytes(value: string): Uint8Array {
  let cleaned = '';
  for (const char of value) {
    if (BASE64URL_VALUES.has(char)) {
      cleaned += char;
    }
  }
  if (cleaned.length % 4 === 1) {
    throw new RangeError('Invalid base64url value: incorrect padding');
  }
  cleaned += '='.repeat((4 - (cleaned.length % 4)) % 4);

  const output: number[] = [];
  for (let index = 0; index < cleaned.length; index += 4) {
    const chunk = cleaned.slice(index, index + 4);
    const first = BASE64URL_VALUES.get(chunk[0] as string);
    const second = BASE64URL_VALUES.get(chunk[1] as string);
    if (first === undefined || second === undefined) {
      throw new RangeError('Invalid base64url value');
    }
    output.push((first << 2) | (second >> 4));
    const third = BASE64URL_VALUES.get(chunk[2] as string);
    if (third !== undefined) {
      output.push(((second & 0x0f) << 4) | (third >> 2));
      const fourth = BASE64URL_VALUES.get(chunk[3] as string);
      if (fourth !== undefined) {
        output.push(((third & 0x03) << 6) | fourth);
      }
    }
  }
  return Uint8Array.from(output);
}

/** binascii.a2b_hex: decode a hex string, rejecting odd lengths and non-hex chars. */
export function hexToBytes(value: string): Uint8Array {
  if (value.length % 2 !== 0) {
    throw new RangeError('Odd-length hex string');
  }
  const output = new Uint8Array(value.length / 2);
  for (let index = 0; index < value.length; index += 2) {
    const pair = value.slice(index, index + 2);
    if (!/^[0-9a-fA-F]{2}$/.test(pair)) {
      throw new RangeError('Non-hexadecimal digit found');
    }
    output[index / 2] = Number.parseInt(pair, 16);
  }
  return output;
}

/** Byte-wise equality, as Python bytes equality. */
export function bytesEqual(left: Uint8Array, right: Uint8Array): boolean {
  return left.length === right.length && left.every((byte, index) => byte === right[index]);
}

function encodeBase64(value: Uint8Array): string {
  let output = '';
  for (let index = 0; index < value.length; index += 3) {
    const first = value[index] as number;
    const second = value[index + 1];
    const third = value[index + 2];
    output += BASE64URL_ALPHABET[first >> 2];
    output += BASE64URL_ALPHABET[((first & 0x03) << 4) | ((second ?? 0) >> 4)];
    output +=
      second === undefined ? '=' : BASE64URL_ALPHABET[((second & 0x0f) << 2) | ((third ?? 0) >> 6)];
    output += third === undefined ? '=' : BASE64URL_ALPHABET[third & 0x3f];
  }
  return output;
}
