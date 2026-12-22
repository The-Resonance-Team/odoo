import { describe, expect, test } from 'bun:test';

import { OM_ACCOUNTS, omAccountCode } from '@odoo/addon-l10n-om';

describe('omAccountCode (chart_template.py:548-553, code_digits 6)', () => {
  test('left-aligns and zero-fills on the right, like f"{code:<06}"', () => {
    // Python: f'1001:<06' == '100100'; it does not left-pad to '001001'.
    expect(omAccountCode('1001', true)).toBe('100100');
    expect(omAccountCode('1001', null)).toBe('100100');
    expect(omAccountCode('1', true)).toBe('100000');
  });

  test('leaves 6-digit codes and long group ranges unchanged', () => {
    expect(omAccountCode('100102', true)).toBe('100102');
    expect(omAccountCode('500600-500649', false)).toBe('500600-500649');
  });

  test('inactive rows are not padded, to avoid code collisions', () => {
    expect(omAccountCode('1001', false)).toBe('1001');
    expect(omAccountCode('2009', false)).toBe('2009');
  });

  test('the bundle is already normalized at 6 digits', () => {
    for (const row of OM_ACCOUNTS) {
      expect(omAccountCode(row.code ?? '', row.active)).toBe(row.code ?? '');
    }
  });
});
