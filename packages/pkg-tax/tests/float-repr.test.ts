// `float_repr` (odoo-old/odoo/tools/float_utils.py:313): `float_is_zero` gives 0.0, then `"%.*f"` on the
// exact binary value with ties to even. The expected strings are Python's output.
import { describe, expect, test } from 'bun:test';

import { floatRepr } from '@odoo/pkg-tax';

describe('floatRepr', () => {
  test('exact ties go to even, unlike toFixed', () => {
    expect(floatRepr(0.125, 2)).toBe('0.12'); // toFixed(2) is "0.13"
    expect(floatRepr(0.375, 2)).toBe('0.38');
    expect(floatRepr(2.5, 0)).toBe('2'); // "%.0f" % 2.5
    expect(floatRepr(3.5, 0)).toBe('4');
    expect(floatRepr(0.5, 0)).toBe('0');
  });

  test('formats the exact binary value, not the shortest decimal', () => {
    expect(floatRepr(1.005, 2)).toBe('1.00'); // 1.005 is 1.00499999999999989...
    expect(floatRepr(2.675, 2)).toBe('2.67');
    expect(floatRepr(1.015, 2)).toBe('1.01');
    expect(floatRepr(0.1 + 0.2, 17)).toBe('0.30000000000000004');
    expect(floatRepr(0.1, 20)).toBe('0.10000000000000000555');
  });

  test('values that are zero at the precision lose their sign', () => {
    expect(floatRepr(-0, 2)).toBe('0.00');
    expect(floatRepr(-0.001, 2)).toBe('0.00');
    expect(floatRepr(0.004, 2)).toBe('0.00');
    expect(floatRepr(-0.4, 0)).toBe('0');
  });

  test('a sign survives rounding to zero when the value is not zero at the precision', () => {
    expect(floatRepr(-0.5, 0)).toBe('-0'); // "%.0f" % -0.5
    expect(floatRepr(-0.005, 2)).toBe('-0.01');
  });

  test('negative, large, small and many-digit values', () => {
    expect(floatRepr(-1234.5, 2)).toBe('-1234.50');
    expect(floatRepr(123456789.1234, 4)).toBe('123456789.1234');
    expect(floatRepr(1e22, 2)).toBe('10000000000000000000000.00');
    expect(floatRepr(1e23, 0)).toBe('99999999999999991611392');
    expect(floatRepr(5e-324, 3)).toBe('0.000');
    expect(floatRepr(12.3456, 3)).toBe('12.346');
    expect(floatRepr(7, 0)).toBe('7');
  });
});
