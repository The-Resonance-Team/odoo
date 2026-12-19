// Python urllib.parse quote/unquote equivalents.
// Source: Python 3 standard library functions used by Odoo 20:
//   cloud_storage_google/models/ir_attachment.py:5,41,46,49
//   cloud_storage_google/utils/cloud_storage_google_utils.py:12,259

const ALWAYS_SAFE = /^[A-Za-z0-9_.\-~]$/;

function percentEncode(character: string): string {
  return [...new TextEncoder().encode(character)]
    .map((byte) => `%${byte.toString(16).toUpperCase().padStart(2, '0')}`)
    .join('');
}

function hexDigit(byte: number): number {
  if (byte >= 0x30 && byte <= 0x39) return byte - 0x30;
  if (byte >= 0x41 && byte <= 0x46) return byte - 0x41 + 10;
  if (byte >= 0x61 && byte <= 0x66) return byte - 0x61 + 10;
  return -1;
}

/**
 * `urllib.parse.quote(value, safe)` (ir_attachment.py:41,46,49 and
 * cloud_storage_google_utils.py:259): letters, digits and `_.-~` are always
 * kept, the characters of `safe` are kept, every other code point is encoded
 * as UTF-8 percent escapes with uppercase hex. Python's default `safe` is
 * `/`.
 */
export function pythonQuote(value: string, safe = '/'): string {
  const safeCharacters = new Set(safe);
  let quoted = '';
  for (const character of value) {
    quoted +=
      ALWAYS_SAFE.test(character) || safeCharacters.has(character)
        ? character
        : percentEncode(character);
  }
  return quoted;
}

/**
 * `urllib.parse.unquote(value)` (ir_attachment.py:41): percent escapes are
 * decoded as UTF-8 bytes and invalid sequences become U+FFFD, matching
 * Python's default `errors='replace'`.
 */
export function pythonUnquote(value: string): string {
  const bytes = new TextEncoder().encode(value);
  const decoded: number[] = [];
  for (let index = 0; index < bytes.length; index += 1) {
    const byte = bytes[index];
    if (byte === 0x25 && index + 2 < bytes.length) {
      const high = hexDigit(bytes[index + 1]);
      const low = hexDigit(bytes[index + 2]);
      if (high >= 0 && low >= 0) {
        decoded.push(high * 16 + low);
        index += 2;
        continue;
      }
    }
    decoded.push(byte);
  }
  return new TextDecoder('utf-8').decode(new Uint8Array(decoded));
}
