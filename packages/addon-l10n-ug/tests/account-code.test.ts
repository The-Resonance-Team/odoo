import { describe, expect, test } from 'bun:test';

import { UG_ACCOUNTS, UG_CODE_DIGITS, ugAccountCode } from '@odoo/addon-l10n-ug';

describe('ugAccountCode (chart_template.py:462, :549-553)', () => {
  test('code_digits is the Odoo default 6', () => {
    expect(UG_CODE_DIGITS).toBe(6);
  });

  test("pads active codes on the right with zeros, Python's '<0' fill", () => {
    expect(ugAccountCode('1410')).toBe('141000');
    expect(ugAccountCode('3528')).toBe('352800');
    expect(ugAccountCode('4117')).toBe('411700');
    expect(ugAccountCode('320114')).toBe('320114');
    expect(ugAccountCode('513001')).toBe('513001');
  });

  test('long codes are unchanged and inactive accounts keep the raw code', () => {
    expect(ugAccountCode('1234567')).toBe('1234567');
    expect(ugAccountCode('1410', false)).toBe('1410');
  });

  test('every UG account code normalizes to at most six characters', () => {
    for (const account of UG_ACCOUNTS) {
      if (account.code === null) continue;
      const code = ugAccountCode(account.code, account.active ?? true);
      expect(code.length).toBeLessThanOrEqual(6);
      expect(code.startsWith(account.code)).toBe(true);
    }
  });
});
