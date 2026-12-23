/**
 * Standard base64 encoding of bytes, like Python's
 * `base64.b64encode(value).decode('ascii')`.
 *
 * Used by Odoo 20 `l10n_gr_edi_e_invoo_bridge/models/account_move_send.py:44`
 * for the final invoice PDF.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Base64 with the standard alphabet and `=` padding. */
export function base64Encode(bytes: Uint8Array): string {
  let encoded = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const second = index + 1 < bytes.length ? bytes[index + 1] : 0;
    const third = index + 2 < bytes.length ? bytes[index + 2] : 0;
    encoded += ALPHABET[first >> 2];
    encoded += ALPHABET[((first & 0x03) << 4) | (second >> 4)];
    encoded += index + 1 < bytes.length ? ALPHABET[((second & 0x0f) << 2) | (third >> 6)] : '=';
    encoded += index + 2 < bytes.length ? ALPHABET[third & 0x3f] : '=';
  }
  return encoded;
}
