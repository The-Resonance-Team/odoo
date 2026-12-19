import { describe, expect, test } from 'bun:test';

import { compressTotpSecret, generateTotpSecret, normalizeTotpSecret } from '../index';

// Odoo 20 source: odoo-old/addons/auth_totp/models/res_users.py:22,103,189-192
const ASCII_SECRET = new TextEncoder().encode('12345678901234567890');

describe('secret normalization (res_users.py:22,103)', () => {
  test('compress removes every whitespace character', () => {
    expect(compressTotpSecret(' GEZD GNBV\nGY3T\tQOJQ ')).toBe('GEZDGNBVGY3TQOJQ');
    expect(compressTotpSecret('')).toBe('');
  });

  test('the setting path compresses then upper-cases', () => {
    expect(normalizeTotpSecret('gezd gnbv\ngy3t qojq')).toBe('GEZDGNBVGY3TQOJQ');
  });
});

describe('generateTotpSecret (res_users.py:189-192)', () => {
  test('encodes 160 bits in base32 and groups by four characters', () => {
    // base64.b32encode(b'12345678901234567890') = GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ
    expect(generateTotpSecret(ASCII_SECRET)).toBe('GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ');
  });

  test('twenty zero bytes are thirty-two A characters', () => {
    expect(generateTotpSecret(new Uint8Array(20))).toBe('AAAA AAAA AAAA AAAA AAAA AAAA AAAA AAAA');
  });

  test('the default draws twenty random bytes', () => {
    const secret = generateTotpSecret();
    expect(secret).toHaveLength(39);
    expect(secret).toMatch(/^[A-Z2-7]{4}( [A-Z2-7]{4}){7}$/);
  });
});
