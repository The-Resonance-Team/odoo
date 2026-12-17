import { describe, expect, test } from 'bun:test';

import {
  buildAmlDefaultDisplayNameList,
  computeCheckNumber,
  computeCheckNumberPadding,
  computeShowCheckNumber,
  fillCheckLine,
  isDecimal,
  validateCheckNumber,
} from '@odoo/addon-account-check-printing';

// Source: odoo-old/addons/account_check_printing/models/account_payment.py
// (Odoo 20 @ 67611077d3ee); Odoo cases are cited where the ORM allows a pure
// equivalent.
describe('_compute_show_check_number (:38-44)', () => {
  test('only for the check method with a number', () => {
    expect(computeShowCheckNumber('check_printing', '001')).toBe(true);
    expect(computeShowCheckNumber('check_printing', null)).toBe(false);
    expect(computeShowCheckNumber('manual', '001')).toBe(false);
  });
});

describe('_constrains_check_number (:46-50)', () => {
  test('str.isdecimal accepts Unicode decimal digits', () => {
    expect(isDecimal('123')).toBe(true);
    expect(isDecimal('١٢٣')).toBe(true);
    expect(isDecimal('12a')).toBe(false);
    expect(isDecimal('')).toBe(false);
  });

  test('a set number must be decimal', () => {
    expect(validateCheckNumber(null)).toBeNull();
    expect(validateCheckNumber('123')).toBeNull();
    expect(validateCheckNumber('12a')).toBe('Check numbers can only consist of digits');
  });
});

describe('_compute_check_number (:95-102)', () => {
  test('manual sequencing and the check method take the sequence value', () => {
    expect(
      computeCheckNumber({
        manualSequencing: true,
        paymentMethodCode: 'check_printing',
        sequenceNextChar: '00042',
      }),
    ).toBe('00042');
  });

  test('otherwise no number', () => {
    expect(
      computeCheckNumber({
        manualSequencing: false,
        paymentMethodCode: 'check_printing',
        sequenceNextChar: '00042',
      }),
    ).toBeNull();
    expect(
      computeCheckNumber({
        manualSequencing: true,
        paymentMethodCode: 'manual',
        sequenceNextChar: '00042',
      }),
    ).toBeNull();
  });
});

describe('_inverse_check_number (:104-108)', () => {
  test('the padding is the number length', () => {
    expect(computeCheckNumberPadding('00042')).toBe(5);
    expect(computeCheckNumberPadding('')).toBeNull();
    expect(computeCheckNumberPadding(null)).toBeNull();
  });
});

describe('_get_aml_default_display_name_list (:123-142)', () => {
  test('no check number keeps the super label', () => {
    expect(buildAmlDefaultDisplayNameList({ checkNumber: null, memo: 'm' })).toBeNull();
  });

  test('the label is Checks - number (test_check_label, test file:198-210)', () => {
    const parts = buildAmlDefaultDisplayNameList({ checkNumber: '2147483647', memo: null });
    expect(parts).toEqual([
      ['label', 'Checks'],
      ['sep', ' - '],
      ['check_number', '2147483647'],
    ]);
    expect(parts?.map(([, value]) => value).join('')).toBe('Checks - 2147483647');
  });

  test('the memo follows after a colon (test_multiple_payments..., test file:303-367)', () => {
    expect(buildAmlDefaultDisplayNameList({ checkNumber: '10001', memo: 'memo' })).toEqual([
      ['label', 'Checks'],
      ['sep', ' - '],
      ['check_number', '10001'],
      ['sep', ': '],
      ['memo', 'memo'],
    ]);
  });
});

describe('_check_fill_line (:214-215)', () => {
  test('empty stays empty', () => {
    expect(fillCheckLine(null)).toBe('');
    expect(fillCheckLine('')).toBe('');
  });

  test('the amount, a space, then stars to 200 code points', () => {
    const filled = fillCheckLine('100');
    expect(filled).toBe('100 ' + '*'.repeat(196));
    expect([...filled].length).toBe(200);
  });

  test('a long amount is not truncated', () => {
    const long = 'x'.repeat(250);
    expect(fillCheckLine(long)).toBe(long + ' ');
  });
});
