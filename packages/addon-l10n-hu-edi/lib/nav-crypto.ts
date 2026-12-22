// Pure port of `decrypt_aes128` of Odoo 20 l10n_hu_edi
// (odoo-old/addons/l10n_hu_edi/models/l10n_hu_edi_connection.py:39-50).

import { createDecipheriv } from 'node:crypto';

/**
 * decrypt_aes128 (l10n_hu_edi_connection.py:39-50): AES-128-ECB decryption with
 * PKCS#7 unpadding. Odoo keys the cipher with the replacement key and decodes
 * the exchange token from base64 before calling this; the caller does the same
 * with `Buffer.from(value, 'base64')`.
 */
export function decryptAes128(key: Uint8Array, encryptedToken: Uint8Array): Uint8Array {
  const decipher = createDecipheriv('aes-128-ecb', key, null);
  return new Uint8Array(Buffer.concat([decipher.update(encryptedToken), decipher.final()]));
}
