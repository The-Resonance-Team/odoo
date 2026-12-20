import { describe, expect, test } from 'bun:test';

import {
  BD_ACCOUNTS,
  BD_CODE_DIGITS,
  bdAccountCode,
  bdAccountValues,
  type BdAccountBundleRow,
} from '@odoo/addon-l10n-bd';

const row = (overrides: Partial<BdAccountBundleRow>): BdAccountBundleRow => ({
  xmlid: 'l10n_bd_test',
  parentXmlid: null,
  active: null,
  name: { en_US: 'Test' },
  code: '999999',
  accountType: 'asset_current',
  reconcile: null,
  nonTrade: null,
  tagXmlids: [],
  depreciationModelXmlid: null,
  ...overrides,
});

describe('bdAccountCode (chart_template.py:462, 549-553)', () => {
  test('pads only active account codes to code_digits', () => {
    expect(BD_CODE_DIGITS).toBe(6);
    expect(bdAccountCode('111', true)).toBe('111000');
    expect(bdAccountCode('111', false)).toBe('111');
    expect(bdAccountCode('111400', true)).toBe('111400');
    expect(bdAccountCode('1', true, 3)).toBe('100');
    expect(bdAccountCode('1', false, 3)).toBe('1');
  });

  test('leaves every shipped account code unchanged', () => {
    for (const account of BD_ACCOUNTS) {
      const active = account.active ?? true;
      expect(bdAccountCode(account.code, active)).toBe(account.code);
    }
  });
});

describe('bdAccountValues (account.account field defaults)', () => {
  test('applies the Odoo defaults for fields the CSV leaves empty', () => {
    expect(bdAccountValues(row({}))).toEqual({
      code: '999999',
      active: true,
      reconcile: false,
      nonTrade: false,
    });
  });

  test('keeps explicit CSV values', () => {
    expect(
      bdAccountValues(row({ active: false, reconcile: true, nonTrade: true, code: '111' })),
    ).toEqual({ code: '111', active: false, reconcile: true, nonTrade: true });
  });

  test('computes reconcile from the account type when the CSV is empty', () => {
    // account_account.py:739-745
    expect(bdAccountValues(row({ accountType: 'asset_receivable' })).reconcile).toBe(true);
    expect(bdAccountValues(row({ accountType: 'liability_payable' })).reconcile).toBe(true);
    expect(bdAccountValues(row({ accountType: 'income' })).reconcile).toBe(false);
    expect(bdAccountValues(row({ accountType: 'expense_direct_cost' })).reconcile).toBe(false);
    expect(bdAccountValues(row({ accountType: 'equity_unaffected' })).reconcile).toBe(false);
    expect(bdAccountValues(row({ accountType: 'asset_current' })).reconcile).toBe(false);
    // An explicit CSV value wins over the compute.
    expect(
      bdAccountValues(row({ accountType: 'asset_receivable', reconcile: false })).reconcile,
    ).toBe(false);
  });
});
