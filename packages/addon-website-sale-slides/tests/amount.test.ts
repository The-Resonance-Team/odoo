// Odoo 20 source: odoo-old/odoo/tools/misc.py:1608-1628 (format_amount),
// odoo-old/odoo/addons/base/models/res_lang.py:456-478 (res.lang.format) and
// :500-546 (split/intersperse). Odoo case:
// odoo-old/odoo/addons/base/tests/test_res_lang.py:11-42
// (test_00_intersperse) exercised through the grouping of formatAmount.
import { describe, expect, test } from 'bun:test';

import { formatAmount } from '../index';

import type { CurrencyFormat, LanguageFormat } from '../index';

const NBSP = '\u00a0';
const ZWSP = '\u2060';

const EN_US: LanguageFormat = { decimalPoint: '.', thousandsSeparator: ',', grouping: [3, 3, 0] };
const USD: CurrencyFormat = {
  decimalPlaces: 2,
  rounding: 0.01,
  position: 'before',
  symbol: '$',
};

function amount(value: number, currency: Partial<CurrencyFormat> = {}, language = EN_US) {
  return formatAmount({ amount: value, currency: { ...USD, ...currency }, language });
}

describe('formatAmount (format_amount, misc.py:1608-1628)', () => {
  test('a positive amount uses the currency decimals and position', () => {
    expect(amount(1234.5)).toBe('$' + NBSP + '1,234.50');
    expect(amount(0)).toBe('$' + NBSP + '0.00');
  });

  test('the amount is rounded at the currency rounding first', () => {
    expect(amount(1.005)).toBe('$' + NBSP + '1.01');
    expect(amount(2.675)).toBe('$' + NBSP + '2.68');
    expect(amount(1.12, { rounding: 0.05 })).toBe('$' + NBSP + '1.10');
  });

  test('a minus sign gains a zero-width no-break space', () => {
    expect(amount(-1234.5)).toBe('$' + NBSP + '-' + ZWSP + '1,234.50');
  });

  test('a currency after the amount is separated by a no-break space', () => {
    expect(
      amount(
        1234.5,
        { position: 'after', symbol: '€' },
        { decimalPoint: ',', thousandsSeparator: ' ', grouping: [3, 3, 0] },
      ),
    ).toBe('1' + NBSP + '234,50' + NBSP + '€');
  });

  test('an empty symbol still leaves the no-break space', () => {
    expect(amount(1, { symbol: '' })).toBe(NBSP + '1.00');
    expect(amount(1, { symbol: '', position: 'after' })).toBe('1.00' + NBSP);
  });

  test('zero decimal places means no decimal point', () => {
    expect(amount(1234, { decimalPlaces: 0 })).toBe('$' + NBSP + '1,234');
    // The currency rounding is applied before the display rounding.
    expect(amount(1234.5, { decimalPlaces: 0, rounding: 1 })).toBe('$' + NBSP + '1,235');
  });
});

describe('formatAmount grouping (intersperse, res_lang.py:534-546)', () => {
  const dotSeparated: LanguageFormat = {
    decimalPoint: ',',
    thousandsSeparator: '.',
    grouping: [],
  };

  function grouped(value: number, grouping: readonly number[]) {
    return amount(value, { decimalPlaces: 0 }, { ...dotSeparated, grouping });
  }

  test('no grouping count leaves the digits whole', () => {
    expect(grouped(12345678, [])).toBe('$' + NBSP + '12345678');
  });

  test('one count separates the tail', () => {
    expect(grouped(12345678, [1])).toBe('$' + NBSP + '1234567.8');
    expect(grouped(12345678, [2])).toBe('$' + NBSP + '123456.78');
  });

  test('a zero repeats the previous count', () => {
    expect(grouped(12345678, [2, 0])).toBe('$' + NBSP + '12.34.56.78');
    expect(grouped(12345678, [2, 0, 1])).toBe('$' + NBSP + '12.34.56.78');
  });

  test('a minus one stops grouping', () => {
    expect(grouped(12345678, [-1, 2])).toBe('$' + NBSP + '12345678');
    expect(grouped(12345678, [2, -1])).toBe('$' + NBSP + '123456.78');
  });

  test('several counts alternate', () => {
    expect(grouped(12345678, [2, 1])).toBe('$' + NBSP + '12345.6.78');
    expect(grouped(12345678, [3, 3, 3, 3])).toBe('$' + NBSP + '12.345.678');
  });
});
