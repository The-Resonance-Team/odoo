import { describe, expect, test } from 'bun:test';

import {
  MN_ACCOUNTS,
  MN_CODE_DIGITS,
  mnAccountCode,
  padMnAccountCode,
  type MnAccountBundleRow,
} from '@odoo/addon-l10n-mn';

describe('MN account code normalization (chart_template.py:548-553)', () => {
  test('code_digits is 8', () => {
    expect(MN_CODE_DIGITS).toBe(8);
  });

  test('pads active codes on the right with zeros', () => {
    expect(padMnAccountCode('1101')).toBe('11010000');
    expect(padMnAccountCode('1')).toBe('10000000');
    expect(padMnAccountCode('10010101')).toBe('10010101');
  });

  test('inactive accounts are not padded (parent codes)', () => {
    expect(padMnAccountCode('1101', false)).toBe('1101');
  });

  test('every shipped account code is already normalized', () => {
    for (const account of MN_ACCOUNTS) {
      const row: MnAccountBundleRow = account;
      expect(mnAccountCode(row)).toBe(row.code);
    }
  });
});
