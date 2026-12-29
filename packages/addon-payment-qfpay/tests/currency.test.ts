import { describe, expect, test } from 'bun:test';

import { toMajorUnits, toMinorUnits } from '@odoo/addon-payment-qfpay';

describe('currency unit conversion (payment/utils.py:146-191)', () => {
  test('1111.11 HKD is 111111 minor units', () => {
    expect(toMinorUnits(1111.11, 2)).toBe(111111);
  });

  test('111111 minor units are 1111.11', () => {
    expect(toMajorUnits(111111, 2)).toBe(1111.11);
  });

  test('zero-decimal currencies keep the amount', () => {
    expect(toMinorUnits(500, 0)).toBe(500);
    expect(toMajorUnits(500, 0)).toBe(500);
  });

  test('rounds down like Odoo', () => {
    expect(toMinorUnits(1.999, 2)).toBe(199);
  });
});
