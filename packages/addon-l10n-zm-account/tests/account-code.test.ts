import { describe, expect, test } from 'bun:test';

import { ZM_ACCOUNTS, ZM_CODE_DIGITS, zmAccountCode } from '@odoo/addon-l10n-zm-account';

describe('zmAccountCode (chart_template.py code normalization)', () => {
  test('code_digits is 7 and shorter codes are padded on the right with zeros', () => {
    expect(ZM_CODE_DIGITS).toBe(7);
    expect(zmAccountCode('1')).toBe('1000000');
    expect(zmAccountCode('21')).toBe('2100000');
    expect(zmAccountCode('240001')).toBe('2400010');
    expect(zmAccountCode('999999')).toBe('9999990');
    expect(zmAccountCode('8300001')).toBe('8300001');
    expect(zmAccountCode('12345678')).toBe('12345678');
  });

  test('inactive accounts keep their code unchanged', () => {
    expect(zmAccountCode('3', false)).toBe('3');
    expect(zmAccountCode('9999', false)).toBe('9999');
    expect(zmAccountCode('1', true)).toBe('1000000');
  });

  test('every active ZM account pads to the code its xmlid names', () => {
    const active = ZM_ACCOUNTS.filter((row) => row.active !== false && row.code !== null);
    expect(active).toHaveLength(89);
    for (const row of active) {
      expect(zmAccountCode(row.code as string, row.active !== false)).toBe(
        row.xmlid.replace('zm_account_', ''),
      );
    }
  });

  test('the 40 inactive rows are the parent-only group accounts', () => {
    const inactive = ZM_ACCOUNTS.filter((row) => row.active === false);
    expect(inactive).toHaveLength(40);
    expect(inactive.every((row) => row.xmlid.startsWith('zm_group_'))).toBe(true);
  });
});
