// Pure HOTP/TOTP primitives the auth_totp_mail flows call.
// Source: odoo-old/addons/auth_totp/models/totp.py (pinned 67611077d3ee).
// auth_totp itself is not ported yet; these functions are private here until
// an addon-auth-totp package exists (docs/diff/auth_totp_mail.md).

import { createHmac } from 'node:crypto';

/** Digits in a code (totp.py:16). */
export const TOTP_DIGITS = 6;
/** Default timestep in seconds (totp.py:17). */
export const TOTP_TIMESTEP = 30;

/** HOTP/TOTP key bytes, or text whose UTF-8 bytes are the key. */
export type TotpKey = string | Uint8Array;

/**
 * hotp (totp.py:43-56): HMAC-SHA1 of the 64-bit big-endian counter, then
 * dynamic truncation at the last nibble, a 31-bit mask and 6 digits.
 */
export function hotp(key: TotpKey, counter: number | bigint): number {
  const counterBytes = new Uint8Array(8);
  new DataView(counterBytes.buffer).setBigUint64(0, BigInt(counter), false);
  const mac = createHmac('sha1', key).update(counterBytes).digest();
  const offset = mac[mac.length - 1] & 0xf;
  const code = mac.readUInt32BE(offset) & 0x7fffffff;
  return code % 10 ** TOTP_DIGITS;
}

export interface TotpMatchOptions {
  /** Current timestamp in seconds; defaults to the current time. */
  readonly t?: number;
  /** Fuzz window in seconds, each side (default 30). */
  readonly window?: number;
  /** Timestep in seconds (default 30). */
  readonly timestep?: number;
}

/**
 * TOTP.match (totp.py:23-41): the first counter in the window whose HOTP code
 * equals `code`, or null. The window covers [t-window, t+window].
 */
export function matchTotp(
  key: TotpKey,
  code: number,
  options: TotpMatchOptions = {},
): number | null {
  const t = options.t ?? Date.now() / 1000;
  const window = options.window ?? TOTP_TIMESTEP;
  const timestep = options.timestep ?? TOTP_TIMESTEP;
  const low = Math.floor((t - window) / timestep);
  const high = Math.floor((t + window) / timestep) + 1;
  for (let counter = low; counter < high; counter += 1) {
    if (hotp(key, counter) === code) {
      return counter;
    }
  }
  return null;
}
