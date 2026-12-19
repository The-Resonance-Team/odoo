// CPython base64.b64decode with validate=False (binascii.a2b_base64),
// the decoder used on the proxy refresh token:
// Source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_auth.py:43
//   hmac.new(base64.b64decode(self.refresh_token), ...)
//
// Python discards characters outside the alphabet, requires the final quad
// to be complete or padded, ignores anything after a padded quad, and rejects
// a lone data character. Node's Buffer.from is far more lenient, so the
// checks below mirror the observed CPython 3.13 behavior.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function invalidLength(dataCharacters: number): Error {
  return new Error(
    'Invalid base64-encoded string: number of data characters (' +
      dataCharacters +
      ') cannot be 1 more than a multiple of 4',
  );
}

/** CPython base64.b64decode(value); throws where Python raises. */
export function pythonB64Decode(value: string): Uint8Array {
  for (const character of value) {
    if ((character.codePointAt(0) ?? 0) > 0x7f) {
      throw new Error('string argument should contain only ASCII characters');
    }
  }
  const filtered = [...value]
    .filter((character) => ALPHABET.includes(character) || character === '=')
    .join('');

  const chunks: Buffer[] = [];
  for (let index = 0; index < filtered.length; index += 4) {
    const quad = filtered.slice(index, index + 4);
    const padding = quad.indexOf('=');
    const data = padding === -1 ? quad : quad.slice(0, padding);
    if (padding !== -1 && /[^=]/.test(quad.slice(padding))) {
      throw new Error('Incorrect padding');
    }
    if (quad.length < 4) {
      if (data.length === 1) throw invalidLength(1);
      // A trailing run of '=' after a complete quad is ignored by CPython.
      if (data.length === 0) break;
      throw new Error('Incorrect padding');
    }
    if (data.length === 1) throw invalidLength(1);
    chunks.push(Buffer.from(quad, 'base64'));
    if (padding !== -1) break;
  }
  return new Uint8Array(Buffer.concat(chunks));
}

/**
 * The refresh token as HMAC key bytes (account_edi_proxy_auth.py:42-45);
 * base64.b64decode rejects a token of a lone data character.
 */
export function decodeRefreshToken(refreshToken: string): Uint8Array {
  return pythonB64Decode(refreshToken);
}
