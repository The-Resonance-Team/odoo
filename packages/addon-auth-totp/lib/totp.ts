// The HOTP/TOTP primitives of Odoo 20 auth_totp.
// Source: odoo-old/addons/auth_totp/models/totp.py (pinned 67611077d3ee)

import { createHmac } from 'node:crypto';

/** Secret size in bits: 160, as recommended by RFC 4226 section 4 (totp.py:8-10). */
export const TOTP_SECRET_SIZE = 160;

/** HMAC algorithm; Google Authenticator does not support another (totp.py:12-17). */
export const TOTP_ALGORITHM = 'sha1';

/** Number of code digits (totp.py:16). */
export const TOTP_DIGITS = 6;

/** Time step in seconds (totp.py:17). */
export const TOTP_TIMESTEP = 30;

export interface TotpMatchOptions {
  /** Current timestamp in seconds; defaults to the wall clock (totp.py:32-33). */
  readonly t?: number;
  /** Fuzz window in seconds around `t` (totp.py:23-31). */
  readonly window?: number;
  /** Time step in seconds (totp.py:23). */
  readonly timestep?: number;
}

/**
 * hotp (totp.py:43-56): HMAC the 64-bit big-endian counter, take the 4 bytes at
 * the dynamic offset, keep 31 bits and reduce to TOTP_DIGITS digits.
 *
 * `counter` must be a non-negative safe integer, as struct.pack(">Q") requires
 * an unsigned 64-bit value.
 */
export function hotp(secret: Uint8Array, counter: number): number {
  if (!Number.isSafeInteger(counter) || counter < 0) {
    throw new RangeError('counter must be a non-negative safe integer');
  }
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac(TOTP_ALGORITHM, secret).update(message).digest();
  const offset = mac[mac.length - 1] & 0xf;
  const code = mac.readUInt32BE(offset) & 0x7fffffff;
  return code % 10 ** TOTP_DIGITS;
}

/**
 * TOTP.match (totp.py:23-41): every counter between `t - window` and
 * `t + window` is accepted, and the first matching counter is returned
 * (null when none matches). The counters are bounded exactly like Odoo's
 * int() divisions.
 */
export function matchTotp(
  secret: Uint8Array,
  code: number,
  options: TotpMatchOptions = {},
): number | null {
  const t = options.t ?? Date.now() / 1000;
  const window = options.window ?? TOTP_TIMESTEP;
  const timestep = options.timestep ?? TOTP_TIMESTEP;
  const low = Math.trunc((t - window) / timestep);
  const high = Math.trunc((t + window) / timestep) + 1;
  for (let counter = low; counter < high; counter += 1) {
    if (hotp(secret, counter) === code) {
      return counter;
    }
  }
  return null;
}
