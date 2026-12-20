import { describe, expect, test } from 'bun:test';

import {
  MX_CREDIT_BALANCE_TAG_XMLID,
  MX_DEBIT_BALANCE_TAG_XMLID,
  mxAccountInternalGroup,
  mxBalanceTagForAccount,
  type MxInternalGroup,
} from '@odoo/addon-l10n-mx';

const tagFor = (
  internalGroup: MxInternalGroup,
  overrides: Partial<Parameters<typeof mxBalanceTagForAccount>[0]> = {},
): string | null =>
  mxBalanceTagForAccount({
    companyCountryCodes: ['MX'],
    internalGroup,
    hasBalanceTag: false,
    ...overrides,
  });

describe('MX account balance tags', () => {
  test('_get_internal_group is the first account-type segment', () => {
    const table: [string, MxInternalGroup | null][] = [
      ['asset_receivable', 'asset'],
      ['asset_cash', 'asset'],
      ['asset_current', 'asset'],
      ['asset_non_current', 'asset'],
      ['asset_prepayments', 'asset'],
      ['asset_fixed', 'asset'],
      ['liability_payable', 'liability'],
      ['liability_credit_card', 'liability'],
      ['liability_current', 'liability'],
      ['liability_non_current', 'liability'],
      ['equity', 'equity'],
      ['equity_unaffected', 'equity'],
      ['equity_retained', 'equity'],
      ['income', 'income'],
      ['income_other', 'income'],
      ['expense', 'expense'],
      ['expense_other', 'expense'],
      ['expense_depreciation', 'expense'],
      ['expense_direct_cost', 'expense'],
      ['off_balance', 'off'],
      ['', null],
    ];
    for (const [accountType, group] of table) {
      expect(mxAccountInternalGroup(accountType)).toBe(group);
    }
  });

  test('asset and expense get the debit tag, other groups the credit tag', () => {
    expect(tagFor('asset')).toBe(MX_DEBIT_BALANCE_TAG_XMLID);
    expect(tagFor('expense')).toBe(MX_DEBIT_BALANCE_TAG_XMLID);
    expect(tagFor('liability')).toBe(MX_CREDIT_BALANCE_TAG_XMLID);
    expect(tagFor('equity')).toBe(MX_CREDIT_BALANCE_TAG_XMLID);
    expect(tagFor('income')).toBe(MX_CREDIT_BALANCE_TAG_XMLID);
  });

  test('off-balance accounts and accounts already tagged are untouched', () => {
    expect(tagFor('off')).toBeNull();
    expect(tagFor('asset', { hasBalanceTag: true })).toBeNull();
    expect(tagFor('liability', { hasBalanceTag: true })).toBeNull();
  });

  test('the tags must exist and a company must be Mexican', () => {
    expect(tagFor('asset', { balanceTagsAvailable: false })).toBeNull();
    expect(tagFor('asset', { companyCountryCodes: [] })).toBeNull();
    expect(tagFor('asset', { companyCountryCodes: ['US'] })).toBeNull();
    expect(tagFor('asset', { companyCountryCodes: ['US', 'MX'] })).toBe(MX_DEBIT_BALANCE_TAG_XMLID);
  });

  test('mirrors Odoo test_create_account_without_code', () => {
    // odoo-old/addons/l10n_mx/tests/test_account_account.py:13-52
    expect(mxAccountInternalGroup('asset_receivable')).toBe('asset');
    expect(tagFor('asset')).toBe('l10n_mx.tag_debit_balance_account');
    expect(mxAccountInternalGroup('liability_current')).toBe('liability');
    expect(tagFor('liability')).toBe('l10n_mx.tag_credit_balance_account');
    expect(mxAccountInternalGroup('off_balance')).toBe('off');
    expect(tagFor('off')).toBeNull();
  });
});
