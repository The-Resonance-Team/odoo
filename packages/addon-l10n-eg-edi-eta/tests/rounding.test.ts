import { describe, expect, test } from 'bun:test';

import {
  ediRound,
  exchangeCurrencyRate,
  floatCompare,
  floatIsZero,
  jsonFloatRound,
} from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/odoo/tools/float_utils.py (Odoo 20 @ 67611077d3ee).
describe('jsonFloatRound / ediRound (float_utils.py:369-408, account_move.py:463-468)', () => {
  test('rounds HALF-UP with the ULP epsilon correction', () => {
    expect(jsonFloatRound(2.675, 2)).toBe(2.68);
    expect(jsonFloatRound(1.005, 2)).toBe(1.01);
    expect(jsonFloatRound(0.125, 2)).toBe(0.13);
  });

  test('ediRound works at five digits', () => {
    expect(ediRound(0.1 + 0.2)).toBe(0.3);
    expect(ediRound(1 / 3)).toBe(0.33333);
    expect(ediRound(1.2 + 9.99556)).toBe(11.19556);
    expect(ediRound(-0.0000001)).toBe(0);
  });
});

describe('floatCompare / floatIsZero (float_utils.py:21-53,170-260)', () => {
  test('compares at the given precision', () => {
    expect(floatCompare(1.432, 1.431, { precisionRounding: 0.01 })).toBe(0);
    expect(floatCompare(1.432, 1.42, { precisionRounding: 0.01 })).toBe(1);
    expect(floatCompare(1.42, 1.432, { precisionRounding: 0.01 })).toBe(-1);
    expect(floatCompare(0.006, 0.002, { precisionRounding: 0.01 })).toBe(1);
  });

  test('zero is anything below the epsilon', () => {
    expect(floatIsZero(0.004, { precisionRounding: 0.01 })).toBe(true);
    expect(floatIsZero(0.006, { precisionRounding: 0.01 })).toBe(false);
    expect(floatIsZero(0, { precisionRounding: 0.01 })).toBe(true);
  });
});

describe('exchangeCurrencyRate (account_move.py:447-461)', () => {
  const lines = [
    { displayType: 'line_section', amountCurrency: 999, balance: 1 },
    { displayType: 'product', amountCurrency: 90, balance: 454.28 },
    { displayType: 'product', amountCurrency: 100, balance: 504.76 },
  ];

  test('recovers the rate from the first product line', () => {
    expect(
      exchangeCurrencyRate({ fromCurrencyName: 'AED', toCurrencyName: 'EGP', lines }),
    ).toBeCloseTo(5.04756, 5);
  });

  test('is 1 for the same currency, no lines, no product line or a zero amount', () => {
    expect(exchangeCurrencyRate({ fromCurrencyName: 'EGP', toCurrencyName: 'EGP', lines })).toBe(1);
    expect(
      exchangeCurrencyRate({ fromCurrencyName: 'AED', toCurrencyName: 'EGP', lines: [] }),
    ).toBe(1);
    expect(
      exchangeCurrencyRate({
        fromCurrencyName: 'AED',
        toCurrencyName: 'EGP',
        lines: [{ displayType: 'line_note', amountCurrency: 10, balance: 50 }],
      }),
    ).toBe(1);
    expect(
      exchangeCurrencyRate({
        fromCurrencyName: 'AED',
        toCurrencyName: 'EGP',
        lines: [{ displayType: 'product', amountCurrency: 0.001, balance: 0.005 }],
      }),
    ).toBe(1);
  });
});
