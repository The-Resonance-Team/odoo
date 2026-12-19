import { describe, expect, test } from 'bun:test';

import {
  TOTP_ALGORITHM,
  TOTP_DIGITS,
  TOTP_SECRET_SIZE,
  TOTP_TIMESTEP,
  hotp,
  matchTotp,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp/models/totp.py
// Known values: RFC 4226 appendix D and RFC 6238 appendix B (SHA-1), the
// same HOTP/TOTP algorithms the Odoo class implements.
const RFC_SECRET = new TextEncoder().encode('12345678901234567890');

describe('constants (totp.py:8-17)', () => {
  test('the parameters Google Authenticator supports', () => {
    expect(TOTP_SECRET_SIZE).toBe(160);
    expect(TOTP_ALGORITHM).toBe('sha1');
    expect(TOTP_DIGITS).toBe(6);
    expect(TOTP_TIMESTEP).toBe(30);
  });
});

describe('hotp (totp.py:43-56)', () => {
  // RFC 4226 appendix D, truncated to 6 digits by Odoo's DIGITS.
  const vectors: readonly (readonly [number, number])[] = [
    [0, 755224],
    [1, 287082],
    [2, 359152],
    [3, 969429],
    [4, 338314],
    [5, 254676],
    [6, 287922],
    [7, 162583],
    [8, 399871],
    [9, 520489],
  ];

  test('matches the RFC 4226 test vectors', () => {
    for (const [counter, code] of vectors) {
      expect(hotp(RFC_SECRET, counter)).toBe(code);
    }
  });

  test('rejects a counter struct.pack(">Q") could not encode', () => {
    expect(() => hotp(RFC_SECRET, -1)).toThrow(RangeError);
    expect(() => hotp(RFC_SECRET, 1.5)).toThrow(RangeError);
    expect(() => hotp(RFC_SECRET, Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });
});

describe('matchTotp (totp.py:23-41)', () => {
  test('accepts the current counter and the counters in the window', () => {
    // t=59: low = int(29/30) = 0, high = int(89/30)+1 = 3, so counters 0..2.
    expect(matchTotp(RFC_SECRET, 287082, { t: 59 })).toBe(1);
    expect(matchTotp(RFC_SECRET, 755224, { t: 59 })).toBe(0);
    expect(matchTotp(RFC_SECRET, 359152, { t: 59 })).toBe(2);
    expect(matchTotp(RFC_SECRET, 969429, { t: 59 })).toBeNull();
  });

  test('a zero window only accepts the current counter', () => {
    expect(matchTotp(RFC_SECRET, 287082, { t: 59, window: 0 })).toBe(1);
    expect(matchTotp(RFC_SECRET, 755224, { t: 59, window: 0 })).toBeNull();
    expect(matchTotp(RFC_SECRET, 359152, { t: 59, window: 0 })).toBeNull();
  });

  test('a custom timestep changes the counter', () => {
    // t=59, timestep=60: low = int(29/60) = 0, high = int(89/60)+1 = 2.
    expect(matchTotp(RFC_SECRET, 755224, { t: 59, timestep: 60 })).toBe(0);
    expect(matchTotp(RFC_SECRET, 287082, { t: 59, timestep: 60 })).toBe(1);
  });

  test('matches the RFC 6238 SHA-1 vectors at their timestamps', () => {
    // 8-digit RFC codes reduced modulo 10 ** 6, as Odoo does.
    expect(matchTotp(RFC_SECRET, 81804, { t: 1111111109 })).toBe(37037036);
    expect(matchTotp(RFC_SECRET, 50471, { t: 1111111111 })).toBe(37037037);
    expect(matchTotp(RFC_SECRET, 5924, { t: 1234567890 })).toBe(41152263);
    expect(matchTotp(RFC_SECRET, 279037, { t: 2000000000 })).toBe(66666666);
    expect(matchTotp(RFC_SECRET, 353130, { t: 20000000000 })).toBe(666666666);
  });
});
