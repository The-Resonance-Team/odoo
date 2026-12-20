import { describe, expect, test } from 'bun:test';

import { KW_ACCOUNTS, KW_CODE_DIGITS, kwAccountCode } from '@odoo/addon-l10n-kw';

describe('kwAccountCode (chart_template.py code_digits normalization)', () => {
  test('the KW template width is six', () => {
    // _get_kw_template_data, template_kw.py:8-12
    expect(KW_CODE_DIGITS).toBe('6');
  });

  test('an active code is zero-filled on the right to six characters', () => {
    // f'{code:<06}': left-aligned, '0' fill.
    expect(kwAccountCode({ code: '1001', active: true })).toBe('100100');
    expect(kwAccountCode({ code: '12345', active: true })).toBe('123450');
  });

  test('an inactive code is left untouched', () => {
    // Inactive accounts are typically parents; no padding avoids collisions.
    expect(kwAccountCode({ code: '1001', active: false })).toBe('1001');
    expect(kwAccountCode({ code: '500600-500649', active: false })).toBe('500600-500649');
  });

  test('a code already six characters or longer is unchanged', () => {
    expect(kwAccountCode({ code: '100201', active: true })).toBe('100201');
    expect(kwAccountCode({ code: '1002010', active: true })).toBe('1002010');
  });

  test('shipped active rows are already normalized and group rows keep their text', () => {
    for (const row of KW_ACCOUNTS) {
      expect(kwAccountCode(row)).toBe(row.code);
    }
  });
});
