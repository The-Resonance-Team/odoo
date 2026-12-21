import { describe, expect, test } from 'bun:test';

import { JO_ACCOUNTS, JO_TAX_GROUPS, joChartTemplateDefaults } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_jo/models/template_jo_standard.py
// at commit 67611077d3ee (:9-59). Every expected value is transcribed there.

const defaults = joChartTemplateDefaults();

const acct = (xmlid: string) => ({ kind: 'ref', model: 'account.account', xmlid }) as const;
const literal = (value: string | boolean) => ({ kind: 'literal', value }) as const;

describe('JO chart-template defaults', () => {
  test('keeps code_digits 6', () => {
    expect(defaults.codeDigits).toBe('6');
  });

  test('pins every company default of _get_jo_standard_res_company', () => {
    expect(defaults.company).toEqual({
      accountFiscalCountryId: { kind: 'ref', model: 'res.country', xmlid: 'base.jo' },
      bankAccountCodePrefix: literal('1000'),
      cashAccountCodePrefix: literal('1009'),
      transferAccountCodePrefix: literal('1001'),
      accountDefaultPosReceivableAccountId: acct('jo_account_100202'),
      incomeCurrencyExchangeAccountId: acct('jo_account_400301'),
      expenseCurrencyExchangeAccountId: acct('jo_account_500903'),
      accountJournalSuspenseAccountId: acct('jo_account_100102'),
      accountJournalEarlyPayDiscountLossAccountId: acct('jo_account_501107'),
      accountJournalEarlyPayDiscountGainAccountId: acct('jo_account_400304'),
      defaultCashDifferenceIncomeAccountId: acct('jo_account_400302'),
      defaultCashDifferenceExpenseAccountId: acct('jo_account_500909'),
      deferredExpenseAccountId: acct('jo_account_100416'),
      deferredRevenueAccountId: acct('jo_account_200401'),
      expenseAccountId: acct('jo_account_500101'),
      incomeAccountId: acct('jo_account_400101'),
      receivableAccountId: acct('jo_account_100201'),
      payableAccountId: acct('jo_account_200101'),
      accountStockValuationId: acct('jo_account_100502'),
      stockAccountProductionCostId: acct('jo_account_100505'),
    });
    expect(Object.keys(defaults.company)).toHaveLength(20);
  });

  test('pins the cash journal default with its Arabic translation', () => {
    expect(defaults.journals).toEqual({
      cash: {
        name: { kind: 'text', value: { en_US: 'Cash', ar_001: 'نقدي' } },
        type: literal('cash'),
        showOnDashboard: literal(true),
      },
    });
  });

  test('pins the inventory account default', () => {
    expect(defaults.accounts).toEqual({
      jo_account_100502: {
        accountStockExpenseId: acct('jo_account_500907'),
        accountStockVariationId: acct('jo_account_500905'),
      },
    });
  });

  test('resolves every target against the shipped bundle', () => {
    const shipped = joChartTemplateDefaults(JO_ACCOUNTS, JO_TAX_GROUPS);
    expect(shipped).toEqual(defaults);
  });

  test('fails closed on an unknown account target', () => {
    const withoutCashDifferenceExpense = JO_ACCOUNTS.filter(
      (row) => row.xmlid !== 'jo_account_500909',
    );
    expect(() => joChartTemplateDefaults(withoutCashDifferenceExpense)).toThrow(
      'unknown_template_default_target: company.defaultCashDifferenceExpenseAccountId -> account.account jo_account_500909',
    );
  });

  test('fails closed on an unknown country target', () => {
    expect(() => joChartTemplateDefaults(JO_ACCOUNTS, [])).toThrow(
      'unknown_template_default_target: company.accountFiscalCountryId -> res.country base.jo',
    );
  });
});
