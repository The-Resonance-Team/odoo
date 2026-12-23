import { describe, expect, test } from 'bun:test';

import {
  odooDateToString,
  odooDatetimeToString,
  odooFloatRepr,
} from '@odoo/addon-l10n-gr-edi-e-invoo';

/**
 * Expected values are Python 3 `'%.*f' % (digits, value)` outputs, normalized
 * like Odoo's `float_repr` (values `float_is_zero` treats as zero become
 * `0.0`). The exact formatter must agree with `toFixed` except on ties, where
 * Python rounds to even and JavaScript away from zero (0.125).
 */
const FLOAT_VECTORS: [value: number, digits: number, expected: string][] = [
  [121, 2, '121.00'],
  [0.125, 2, '0.12'],
  [0.375, 2, '0.38'],
  [2.675, 2, '2.67'],
  [1.005, 2, '1.00'],
  [2.5, 0, '2'],
  [1.5, 0, '2'],
  [-0.004, 2, '0.00'],
  [-0.006, 2, '-0.01'],
  [-0, 2, '0.00'],
  [123456789.1234, 2, '123456789.12'],
  [1e20, 2, '100000000000000000000.00'],
  [1.45, 1, '1.4'],
  [0.615, 2, '0.61'],
  [0.005, 2, '0.01'],
  [0.015, 2, '0.01'],
  [1e-7, 2, '0.00'],
  [-1e-7, 2, '0.00'],
  [Infinity, 2, 'inf'],
  [-Infinity, 2, '-inf'],
  [NaN, 2, 'nan'],
];

describe('odooFloatRepr', () => {
  for (const [value, digits, expected] of FLOAT_VECTORS) {
    test(`${value} at ${digits} digits is ${expected}`, () => {
      expect(odooFloatRepr(value, digits)).toBe(expected);
    });
  }

  test('keeps three digits when asked', () => {
    expect(odooFloatRepr(1.0005, 3)).toBe('1.000');
    expect(odooFloatRepr(1.0015, 3)).toBe('1.002');
  });
});

describe('Odoo date strings', () => {
  test('date drops the time', () => {
    expect(odooDateToString(new Date('2024-01-01T22:01:00Z'))).toBe('2024-01-01');
  });

  test('datetime truncates milliseconds', () => {
    expect(odooDatetimeToString(new Date('2024-01-01T12:34:56.789Z'))).toBe('2024-01-01 12:34:56');
  });
});
