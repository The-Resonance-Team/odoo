import { describe, expect, test } from 'bun:test';

import {
  finnishCheckDigit,
  number2numeric,
  paymentReferenceFinnish,
  REFERENCE_REQUIRES_DIGITS,
} from '../index';

// Expected values come from Odoo 20. The algorithm is the one in
// l10n_fi_sale/models/sale.py:17-46; the reference vectors are the ones Odoo
// asserts in l10n_fi/tests/test_references.py (test_payment_reference_fi),
// where the identical algorithm lives on account.move.

describe('number2numeric', () => {
  test('drops every non-digit (sale.py:19)', () => {
    expect(number2numeric('INV123')).toBe('123');
    expect(number2numeric('ABC1B2B9C')).toBe('129');
    expect(number2numeric('13-2')).toBe('132');
  });

  test('pads a short number behind 11 to three digits (sale.py:24-25)', () => {
    expect(number2numeric('-1')).toBe('111');
    expect(number2numeric('0')).toBe('110');
    expect(number2numeric('26')).toBe('126');
  });

  test('keeps three to nineteen digits untouched (sale.py:24-27)', () => {
    expect(number2numeric('132')).toBe('132');
    expect(number2numeric('1234567890123456789')).toBe('1234567890123456789');
  });

  test('cuts a number longer than nineteen digits (sale.py:26-27)', () => {
    expect(number2numeric('123456789012345678901234567890')).toBe('1234567890123456789');
  });

  test('raises the Odoo UserError message when no digit is left (sale.py:20-21)', () => {
    expect(() => number2numeric('QWERTY')).toThrow(REFERENCE_REQUIRES_DIGITS);
    expect(() => number2numeric('')).toThrow(REFERENCE_REQUIRES_DIGITS);
  });
});

describe('finnishCheckDigit', () => {
  test('weights the digits 7, 3, 1 from the end (sale.py:33-36)', () => {
    expect(finnishCheckDigit('123')).toBe('2');
    expect(finnishCheckDigit('132')).toBe('6');
  });

  test('a sum that is a multiple of ten gives 0 (sale.py:37-38)', () => {
    // 9*7 + 2*3 + 1*1 = 70, and 10 - (70 % 10) is taken modulo 10.
    expect(finnishCheckDigit('129')).toBe('0');
  });

  test('rejects a non-digit base instead of Python int()', () => {
    expect(() => finnishCheckDigit('12A')).toThrow(
      'Check digit base must contain numeric characters',
    );
  });
});

describe('paymentReferenceFinnish', () => {
  test('appends the check digit (sale.py:40-46)', () => {
    expect(paymentReferenceFinnish('INV123')).toBe('1232');
    expect(paymentReferenceFinnish('132')).toBe('1326');
    expect(paymentReferenceFinnish('ABC1B2B9C')).toBe('1290');
    expect(paymentReferenceFinnish('-1')).toBe('1119');
    expect(paymentReferenceFinnish('0')).toBe('1106');
    expect(paymentReferenceFinnish('26')).toBe('1261');
    expect(paymentReferenceFinnish('123456789012345678901234567890')).toBe('12345678901234567894');
  });

  test('propagates the invalid-reference error', () => {
    expect(() => paymentReferenceFinnish('QWERTY')).toThrow(REFERENCE_REQUIRES_DIGITS);
  });
});
