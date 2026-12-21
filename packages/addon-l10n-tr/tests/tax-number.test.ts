import { describe, expect, test } from 'bun:test';

import {
  compactTrTaxNumber,
  isValidTckimlik,
  isValidTrTaxNumber,
  isValidVkn,
  trTaxNumberKind,
  vknCheckDigit,
} from '../index';

// Vectors are the doctest examples of python-stdnum (the library Odoo calls in
// res_partner.check_vat_tr): stdnum/tr/tckimlik.py and stdnum/tr/vkn.py.
describe('Turkish tax number validation (res.partner.check_vat_tr)', () => {
  test('T.C. Kimlik No: the stdnum examples', () => {
    expect(isValidTckimlik('17291716060')).toBe(true);
    expect(isValidTckimlik('17291716050')).toBe(false); // InvalidChecksum
    expect(isValidTckimlik('1729171606')).toBe(false); // InvalidLength
    expect(isValidTckimlik('07291716092')).toBe(false); // leading zero
  });

  test('VKN: the stdnum examples', () => {
    expect(isValidVkn('4540536920')).toBe(true);
    expect(isValidVkn('4540536921')).toBe(false); // InvalidChecksum
    expect(isValidVkn('454053692')).toBe(false); // InvalidLength
    expect(vknCheckDigit('454053692')).toBe('0');
  });

  test('check_vat_tr tries T.C. Kimlik first, then VKN', () => {
    expect(trTaxNumberKind('17291716060')).toBe('tckimlik');
    expect(trTaxNumberKind('4540536920')).toBe('vkn');
    expect(trTaxNumberKind('4540536921')).toBeNull();
    expect(isValidTrTaxNumber('17291716060')).toBe(true);
    expect(isValidTrTaxNumber('4540536920')).toBe(true);
    expect(isValidTrTaxNumber('')).toBe(false);
    expect(isValidTrTaxNumber('not-a-number')).toBe(false);
  });

  test('compact only trims surrounding whitespace, like stdnum.util.clean()', () => {
    expect(compactTrTaxNumber('  4540536920  ')).toBe('4540536920');
    expect(compactTrTaxNumber('4540-536920')).toBe('4540-536920');
    expect(isValidVkn(' 4540536920 ')).toBe(true);
    expect(isValidVkn('4540 536920')).toBe(false);
  });
});
