import { describe, expect, test } from 'bun:test';

import {
  computeCheckNextNumber,
  getCheckPrintingLayouts,
  MAX_INT32,
  validateCheckNextNumber,
} from '@odoo/addon-account-check-printing';

// Source: odoo-old/addons/account_check_printing/models/account_journal.py
// (Odoo 20 @ 67611077d3ee).
describe('_compute_check_next_number (:48-55)', () => {
  test('the sequence value, or 1 without a sequence', () => {
    expect(computeCheckNextNumber('00042')).toBe('00042');
    expect(computeCheckNextNumber(null)).toBe('1');
  });
});

describe('_inverse_check_next_number (:57-77)', () => {
  test('a non-numeric number is rejected (test file:603-610)', () => {
    expect(validateCheckNextNumber({ checkNextNumber: 'F1234', sequenceNext: 1 })).toEqual({
      kind: 'error',
      message: 'Next Check Number should only contains numbers.',
    });
  });

  test('a number below the sequence is rejected', () => {
    expect(validateCheckNextNumber({ checkNextNumber: '41', sequenceNext: 42 })).toEqual({
      kind: 'error',
      message:
        'The last check number was 42. In order to avoid a check being rejected ' +
        'by the bank, you can only use a greater number.',
    });
  });

  test('a number above the int32 range is rejected (test file:586-601)', () => {
    const result = validateCheckNextNumber({
      checkNextNumber: String(MAX_INT32 + 1),
      sequenceNext: 1,
    });
    expect(result).toEqual({
      kind: 'error',
      message:
        'The check number you entered (2147483648) exceeds the maximum allowed value of ' +
        '2147483647. Please enter a smaller number.',
    });
  });

  test('a valid number updates the sequence to the value with its width', () => {
    expect(validateCheckNextNumber({ checkNextNumber: '00043', sequenceNext: 42 })).toEqual({
      kind: 'ok',
      next: 43,
      padding: 5,
    });
    expect(
      validateCheckNextNumber({ checkNextNumber: String(MAX_INT32), sequenceNext: 1 }),
    ).toEqual({
      kind: 'ok',
      next: MAX_INT32,
      padding: 10,
    });
  });
});

describe('_get_check_printing_layouts (:43-46)', () => {
  test('the disabled entry is filtered out', () => {
    expect(
      getCheckPrintingLayouts([
        ['disabled', 'None'],
        ['l10n_us.check_layout', 'US Check'],
        ['other.layout', 'Other'],
      ]),
    ).toEqual([
      ['l10n_us.check_layout', 'US Check'],
      ['other.layout', 'Other'],
    ]);
  });
});
