import { describe, expect, test } from 'bun:test';

import { hotp, matchTotp, TOTP_DIGITS, TOTP_TIMESTEP } from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp/models/totp.py (pinned 67611077d3ee)
// hotp :54-68 and TOTP.match :20-52. auth_totp ships no unit test for hotp, so
// the vectors are RFC 4226 appendix D and RFC 6238 appendix B.

/** RFC 4226/6238 secret: the ASCII text "12345678901234567890". */
const RFC_SECRET = '12345678901234567890';

/** RFC 4226 appendix D, counters 0 to 9. */
const RFC_CODES = [755224, 287082, 359152, 969429, 338314, 254676, 287922, 162583, 399871, 520489];

describe('hotp (totp.py:54-68)', () => {
  test('matches the RFC 4226 appendix D vectors', () => {
    expect(RFC_CODES.map((_, counter) => hotp(RFC_SECRET, counter))).toEqual(RFC_CODES);
  });

  test('accepts byte keys', () => {
    expect(hotp(new TextEncoder().encode(RFC_SECRET), 0)).toBe(755224);
  });

  test("keeps Odoo's 6 digits and 30 second timestep", () => {
    expect(TOTP_DIGITS).toBe(6);
    expect(TOTP_TIMESTEP).toBe(30);
  });
});

describe('matchTotp (totp.py:20-52)', () => {
  test('finds the counter of the code at t=59 (RFC 6238 SHA1 vector)', () => {
    // RFC 6238 gives 94287082 for 8 digits at t=59; Odoo keeps 6: 287082.
    expect(matchTotp(RFC_SECRET, 287082, { t: 59 })).toBe(1);
  });

  test('accepts the previous and next timestep inside the window', () => {
    expect(matchTotp(RFC_SECRET, hotp(RFC_SECRET, 0), { t: 59 })).toBe(0);
    expect(matchTotp(RFC_SECRET, hotp(RFC_SECRET, 2), { t: 59 })).toBe(2);
  });

  test('returns null outside the window', () => {
    expect(matchTotp(RFC_SECRET, hotp(RFC_SECRET, 3), { t: 59 })).toBeNull();
  });

  test('honors an explicit timestep and window', () => {
    expect(
      matchTotp(RFC_SECRET, hotp(RFC_SECRET, 42), {
        t: 42 * 3600 + 5,
        window: 3600,
        timestep: 3600,
      }),
    ).toBe(42);
  });
});
