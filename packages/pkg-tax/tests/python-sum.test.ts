// pythonSum against CPython 3.12's own `sum()`: expected values come from
// fixtures/generate-python-sum.py run in the capture image. Compared with Object.is.
import { describe, expect, test } from 'bun:test';

import { pythonSum } from '@odoo/pkg-tax/python-sum';

import fixture from './fixtures/python-sum.json';

const NON_FINITE: Record<string, number> = { inf: Infinity, '-inf': -Infinity, nan: Number.NaN };
const decode = (value: number | string): number =>
  typeof value === 'string' ? NON_FINITE[value]! : value;

describe('pythonSum matches CPython 3.12 sum()', () => {
  test('fixture comes from Python 3.12 and covers compensated cases', () => {
    expect(fixture.python.startsWith('3.12.')).toBe(true);
    const naiveDiffers = fixture.cases.filter((c) => {
      const values = c.values.map(decode);
      return !Object.is(
        values.reduce((sum, x) => sum + x, 0),
        decode(c.sum),
      );
    });
    expect(naiveDiffers.length).toBeGreaterThan(20);
  });

  for (const [i, c] of fixture.cases.entries()) {
    test(`case ${i}: sum(${c.values.join(', ')})`, () => {
      expect(Object.is(pythonSum(c.values.map(decode)), decode(c.sum))).toBe(true);
    });
  }
});
