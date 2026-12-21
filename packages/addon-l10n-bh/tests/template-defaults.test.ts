import { describe, expect, test } from 'bun:test';

import {
  BH_ACCOUNTS,
  BH_TAX_GROUPS,
  BhDataError,
  bhChartTemplateDefaults,
  type BhTemplateDefaultValue,
} from '@odoo/addon-l10n-bh';

const literal = (value: string): BhTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): BhTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const country = (xmlid: string): BhTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): BhDataError => {
  try {
    run();
  } catch (error) {
    return error as BhDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('bhChartTemplateDefaults (template_bh.py)', () => {
  test('pins the template defaults', () => {
    expect(bhChartTemplateDefaults()).toEqual({
      code: 'bh',
      // _get_bh_template_data, template_bh.py:8-12
      codeDigits: '6',
      // _get_bh_res_company, template_bh.py:14-39
      company: {
        accountFiscalCountryId: country('base.bh'),
        bankAccountCodePrefix: literal('1000'),
        cashAccountCodePrefix: literal('1009'),
        transferAccountCodePrefix: literal('1001'),
        accountDefaultPosReceivableAccountId: account('bh_account_100202'),
        incomeCurrencyExchangeAccountId: account('bh_account_400301'),
        expenseCurrencyExchangeAccountId: account('bh_account_500903'),
        accountJournalSuspenseAccountId: account('bh_account_100102'),
        accountJournalEarlyPayDiscountLossAccountId: account('bh_account_501107'),
        accountJournalEarlyPayDiscountGainAccountId: account('bh_account_400304'),
        defaultCashDifferenceIncomeAccountId: account('bh_account_400302'),
        defaultCashDifferenceExpenseAccountId: account('bh_account_500909'),
        deferredExpenseAccountId: account('bh_account_100416'),
        deferredRevenueAccountId: account('bh_account_200401'),
        expenseAccountId: account('bh_account_500101'),
        incomeAccountId: account('bh_account_400101'),
        receivableAccountId: account('bh_account_100201'),
        payableAccountId: account('bh_account_200101'),
        accountStockValuationId: account('bh_account_100502'),
        stockAccountProductionCostId: account('bh_account_100505'),
      },
    });
  });

  test('every reference resolves against the shipped bundle', () => {
    const defaults = bhChartTemplateDefaults();
    const accountIds = new Set(BH_ACCOUNTS.map((row) => row.xmlid));
    const countries = new Set(BH_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`));
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountIds.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countries.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the chart fails closed', () => {
    const error = thrown(() =>
      bhChartTemplateDefaults(
        BH_ACCOUNTS.filter((row) => row.xmlid !== 'bh_account_100202'),
        BH_TAX_GROUPS,
      ),
    );
    expect(error).toBeInstanceOf(BhDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('bh.company.accountDefaultPosReceivableAccountId');
    expect(error.message).toContain('account.account bh_account_100202');
  });

  test('a country the chart does not evidence fails closed', () => {
    const error = thrown(() => bhChartTemplateDefaults(BH_ACCOUNTS, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('bh.company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.bh');
  });
});
