import { describe, expect, test } from 'bun:test';

import { checkSalaryDistribution, validateBarcode, validatePin } from '../index';

// Odoo 20 source: odoo-old/addons/hr/models/hr_employee.py:1922-1926 (pin),
// :1928-1935 (barcode) and :489-508 (salary distribution, with
// odoo/tools/float_utils.py:157-186). Odoo case:
// odoo-old/addons/hr/tests/test_hr_employee.py test_badge_validation.

describe('validatePin (_verify_pin, :1922-1926)', () => {
  test('a set PIN must be digits', () => {
    expect(validatePin('1234')).toBeNull();
    expect(validatePin('0012')).toBeNull();
    expect(validatePin('١٢٣')).toBeNull();
    expect(validatePin('12a4')).toBe('The PIN must be a sequence of digits.');
    expect(validatePin('12 34')).toBe('The PIN must be a sequence of digits.');
    expect(validatePin('12.3')).toBe('The PIN must be a sequence of digits.');
  });

  test('an empty PIN is not checked', () => {
    expect(validatePin('')).toBeNull();
    expect(validatePin(null)).toBeNull();
    expect(validatePin(undefined)).toBeNull();
  });
});

describe('validateBarcode (_verify_barcode, :1928-1935)', () => {
  test('printable ASCII without spaces passes', () => {
    expect(validateBarcode('Test@badge_1')).toBeNull();
    expect(validateBarcode('A'.repeat(18))).toBeNull();
  });

  test('the Odoo invalid barcodes are rejected', () => {
    // test_badge_validation.
    for (const barcode of [
      'Testàë@badge',
      'Test badge',
      ' Testbadge',
      'Testbadge ',
      'Testbadge\n',
      'A'.repeat(19),
    ]) {
      expect(validateBarcode(barcode)).toBe(
        'The Badge ID must contain only printable ASCII characters, without spaces, and be no longer than 18 characters.',
      );
    }
  });

  test('an empty barcode is not checked', () => {
    expect(validateBarcode('')).toBeNull();
    expect(validateBarcode(null)).toBeNull();
  });
});

describe('checkSalaryDistribution (_check_salary_distribution, :489-508)', () => {
  test('an empty distribution passes', () => {
    expect(checkSalaryDistribution(null)).toBeNull();
    expect(checkSalaryDistribution({})).toBeNull();
  });

  test('percentages summing to 100 pass', () => {
    expect(
      checkSalaryDistribution({
        '1': { amount: 60, amount_is_percentage: true },
        '2': { amount: 40, amount_is_percentage: true },
      }),
    ).toBeNull();
  });

  test('the total is checked at four digits of precision', () => {
    // float_is_zero(total - 100, precision_digits=4).
    expect(
      checkSalaryDistribution({
        '1': { amount: 99.99999, amount_is_percentage: true },
      }),
    ).toBeNull();
    expect(checkSalaryDistribution({ '1': { amount: 99.9999, amount_is_percentage: true } })).toBe(
      'Total salary distribution on bank accounts must be exactly 100%.',
    );
    expect(
      checkSalaryDistribution({
        '1': { amount: 100, amount_is_percentage: true },
        '2': { amount: 0.0001, amount_is_percentage: true },
      }),
    ).toBe('Total salary distribution on bank accounts must be exactly 100%.');
  });

  test('each percentage must be a number between 0 and 100', () => {
    const message = 'Each amount percentage must be a number between 0 and 100.';
    expect(checkSalaryDistribution({ '1': { amount: 101, amount_is_percentage: true } })).toBe(
      message,
    );
    expect(checkSalaryDistribution({ '1': { amount: -1, amount_is_percentage: true } })).toBe(
      message,
    );
    expect(
      checkSalaryDistribution({
        '1': { amount: '50' as unknown as number, amount_is_percentage: true },
      }),
    ).toBe(message);
    expect(checkSalaryDistribution({ '1': { amount_is_percentage: true } })).toBe(message);
  });

  test('non-percentage entries are neither checked nor summed', () => {
    expect(
      checkSalaryDistribution({
        '1': { amount: 100, amount_is_percentage: true },
        '2': { amount: 1000, amount_is_percentage: false },
      }),
    ).toBeNull();
    expect(
      checkSalaryDistribution({
        '1': { amount: 'not a number' as unknown as number, amount_is_percentage: false },
      }),
    ).toBeNull();
  });

  test('an explicit null percentage flag is false, like dict.get', () => {
    expect(
      checkSalaryDistribution({ '1': { amount: 1000, amount_is_percentage: null } }),
    ).toBeNull();
  });

  test('without any percentage entry the total is not checked', () => {
    expect(
      checkSalaryDistribution({
        '1': { amount: 10, amount_is_percentage: false },
        '2': { amount: 20, amount_is_percentage: false },
      }),
    ).toBeNull();
  });
});
