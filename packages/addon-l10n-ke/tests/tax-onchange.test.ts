import { describe, expect, test } from 'bun:test';

import { keItemCodeAfterAmountChange, keShouldResetItemCode } from '@odoo/addon-l10n-ke';

describe('account.tax item-code onchange (l10n_ke/models/account_tax.py:14-19)', () => {
  test('a changed amount resets the item code', () => {
    expect(keShouldResetItemCode(16, 8)).toBe(true);
    expect(keItemCodeAfterAmountChange(16, 8, 'item_code_1')).toBeNull();
  });

  test('an unchanged amount keeps the item code', () => {
    expect(keShouldResetItemCode(16, 16)).toBe(false);
    expect(keItemCodeAfterAmountChange(16, 16, 'item_code_1')).toBe('item_code_1');
  });

  test('the comparison is exact, like Python float inequality', () => {
    expect(keShouldResetItemCode(0, -0)).toBe(false);
    expect(keShouldResetItemCode(0, 0.0001)).toBe(true);
    expect(keItemCodeAfterAmountChange(8, 8.0000001, null)).toBeNull();
  });

  test('an unset item code stays unset when the amount is unchanged', () => {
    expect(keItemCodeAfterAmountChange(0, 0, null)).toBeNull();
  });
});
