// cp1251 (Windows-1251) byte codec.
//
// Odoo encodes the fiscal-device payload with Python's 'cp1251' codec
// (l10n_ke_edi_tremol/models/account_move.py:63, 152, 226-237). The byte-to-char
// table is taken from the platform's windows-1251 decoder so the mapping is the
// codec's, not a hand-copied one; encoding a character the codec leaves
// undefined fails like Python's UnicodeEncodeError.

const CP1251 = 'windows-1251';

const decoder = new TextDecoder(CP1251);

const byteByChar = new Map<string, number>();
for (let byte = 0; byte < 0x100; byte += 1) {
  const char = decoder.decode(Uint8Array.of(byte));
  // U+FFFD marks a byte the codec leaves undefined (0x98 in cp1251).
  if (char !== '\uFFFD' && !byteByChar.has(char)) byteByChar.set(char, byte);
}

/**
 * Encodes text as cp1251 bytes. Throws a RangeError for a character cp1251
 * cannot represent, mirroring Python's UnicodeEncodeError.
 */
export function encodeCp1251(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  let length = 0;
  for (const char of text) {
    const byte = byteByChar.get(char);
    if (byte === undefined) {
      const code = char.codePointAt(0) ?? 0;
      throw new RangeError(
        `cp1251 cannot encode U+${code.toString(16).toUpperCase().padStart(4, '0')}`,
      );
    }
    bytes[length] = byte;
    length += 1;
  }
  return bytes.slice(0, length);
}

/** Decodes cp1251 bytes, as `msg.decode('cp1251')` does at account_move.py:285. */
export function decodeCp1251(bytes: Uint8Array): string {
  return decoder.decode(bytes);
}
