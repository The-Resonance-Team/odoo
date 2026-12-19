// Secret helpers of Odoo 20 auth_totp.
// Source: odoo-old/addons/auth_totp/ (pinned 67611077d3ee)

import { randomBytes } from 'node:crypto';

import { encodeBase32 } from './base32';
import { TOTP_SECRET_SIZE } from './totp';

/**
 * compress (models/res_users.py:22, wizard/auth_totp_wizard.py:17):
 * re.sub(r'\s', '') removes every whitespace character.
 */
export function compressTotpSecret(secret: string): string {
  return secret.replace(/\s/g, '');
}

/**
 * The normalization of _totp_try_setting (models/res_users.py:103): the typed
 * secret is compressed and upper-cased before being decoded.
 */
export function normalizeTotpSecret(secret: string): string {
  return compressTotpSecret(secret).toUpperCase();
}

/**
 * action_totp_enable_wizard secret generation (models/res_users.py:189-192):
 * 160 random bits are base32-encoded, then grouped by four characters for
 * readability. `bytes` is the os.urandom(secret_bytes_count) input, injectable
 * for deterministic tests.
 */
export function generateTotpSecret(bytes: Uint8Array = randomBytes(TOTP_SECRET_SIZE / 8)): string {
  const encoded = encodeBase32(bytes);
  const groups: string[] = [];
  // Odoo's zip(*[iter(secret)]*4) silently drops a trailing partial group.
  for (let offset = 0; offset + 4 <= encoded.length; offset += 4) {
    groups.push(encoded.slice(offset, offset + 4));
  }
  return groups.join(' ');
}
