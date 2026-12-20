import { describe, expect, test } from 'bun:test';

import { checkUyVat, splitUyVat, uyRutCheckDigit } from '@odoo/addon-l10n-uy';

describe('Uruguayan RUT validation (res_partner.py check_vat_uy)', () => {
  test('accepts the Odoo test vectors', () => {
    for (const value of ['215521750017', '21-55217500-17', '21 55217500 17', 'UY215521750017']) {
      expect(checkUyVat(value)).toBe(true);
    }
  });

  test('rejects a bad check digit, dots and letters', () => {
    expect(checkUyVat('215521750018')).toBe(false);
    expect(checkUyVat('21.55217500.17')).toBe(false);
    expect(checkUyVat('2155 ABC 21750017')).toBe(false);
    expect(checkUyVat('')).toBe(false);
    expect(checkUyVat('123')).toBe(false);
  });

  test('rejects a prefix outside 01..22 even with a valid check digit', () => {
    const body = '23552175001';
    expect(checkUyVat(body + uyRutCheckDigit(body))).toBe(false);
    const zeroMiddle = '21000000001';
    expect(checkUyVat(zeroMiddle + uyRutCheckDigit(zeroMiddle))).toBe(false);
    const not001 = '21552175002';
    expect(checkUyVat(not001 + uyRutCheckDigit(not001))).toBe(false);
  });

  test('computes the check digit with the stdnum weights', () => {
    expect(uyRutCheckDigit('21552175001')).toBe('7');
    // -total % 11 is 0..10; a two-character '10' can never match a one-digit RUT.
    for (let n = 0; n < 100; n += 1) {
      const body = String(n).padStart(11, '0');
      expect(uyRutCheckDigit(body)).toMatch(/^(10|[0-9])$/);
    }
  });

  test('splitUyVat removes spaces and hyphens and the UY prefix', () => {
    expect(splitUyVat('UY21-552 17500-17')).toBe('215521750017');
    expect(splitUyVat('21.55217500.17')).toBe('21.55217500.17');
    expect(splitUyVat('uy215521750017')).toBe('215521750017');
  });
});
