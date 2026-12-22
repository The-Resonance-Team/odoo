import { describe, expect, test } from 'bun:test';

import {
  FIK_CREDITOR_NUMBER_ERROR,
  checkFikCreditorNumber,
  computeFikCreditorNumber,
  fikCreditorNumber,
} from '@odoo/addon-l10n-dk-fik';

// Ported from odoo-old/addons/l10n_dk_fik/models/account_journal.py
// (Odoo 20 @ 67611077d3ee). l10n_dk_fik has no tests of its own; the values
// follow the source lines cited per describe block.

describe('fikCreditorNumber (account_journal.py:39-41)', () => {
  test('keeps the last eight digits of a formatted bank account number', () => {
    expect(fikCreditorNumber('DK50 0040 0440 1162 43')).toBe('40116243');
  });

  test('keeps only the last eight digits of a longer number', () => {
    expect(fikCreditorNumber('123456789012')).toBe('56789012');
  });

  test('zero pads a number shorter than eight digits', () => {
    expect(fikCreditorNumber('1234')).toBe('00001234');
  });

  test('keeps an exactly eight digit number', () => {
    expect(fikCreditorNumber('88655702')).toBe('88655702');
  });

  test('drops non-digit characters before slicing', () => {
    expect(fikCreditorNumber('ABC-123')).toBe('00000123');
    expect(fikCreditorNumber('DK 0040/0440')).toBe('00400440');
  });

  test('an empty or missing account number gives the 00000000 placeholder', () => {
    expect(fikCreditorNumber('')).toBe('00000000');
    expect(fikCreditorNumber(null)).toBe('00000000');
    expect(fikCreditorNumber(undefined)).toBe('00000000');
    expect(fikCreditorNumber('no digits here')).toBe('00000000');
  });
});

describe('computeFikCreditorNumber (account_journal.py:30-43)', () => {
  test('a FIK reference model takes the first bank account number', () => {
    expect(computeFikCreditorNumber('dk_fik_71', 'DK50 0040 0440 1162 43')).toBe('40116243');
    expect(computeFikCreditorNumber('dk_fik_75', '1234')).toBe('00001234');
  });

  test('a FIK reference model without a bank account number uses the placeholder', () => {
    expect(computeFikCreditorNumber('dk_fik_71', null)).toBe('00000000');
    expect(computeFikCreditorNumber('dk_fik_75', '')).toBe('00000000');
  });

  test('any other reference model clears the field (Odoo writes False)', () => {
    expect(computeFikCreditorNumber('odoo', 'DK50 0040 0440 1162 43')).toBeNull();
    expect(computeFikCreditorNumber('euro', '88655702')).toBeNull();
    expect(computeFikCreditorNumber(null, '88655702')).toBeNull();
    expect(computeFikCreditorNumber(undefined, '88655702')).toBeNull();
  });
});

describe('checkFikCreditorNumber (account_journal.py:45-53)', () => {
  test('accepts exactly eight digits for a FIK model', () => {
    expect(checkFikCreditorNumber('dk_fik_71', '88655702')).toBeNull();
    expect(checkFikCreditorNumber('dk_fik_75', '00000000')).toBeNull();
  });

  test('rejects a missing, shorter, longer or non-digit value with the Odoo message', () => {
    for (const invalid of ['', null, undefined, '1234567', '123456789', 'abcdefgh', '1234 567']) {
      expect(checkFikCreditorNumber('dk_fik_71', invalid)).toBe(FIK_CREDITOR_NUMBER_ERROR);
    }
  });

  test('skips models that are not FIK models', () => {
    expect(checkFikCreditorNumber('odoo', 'not a number')).toBeNull();
    expect(checkFikCreditorNumber(null, null)).toBeNull();
  });
});
