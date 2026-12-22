import { describe, expect, test } from 'bun:test';

import {
  OM_ACCOUNTS,
  OM_TAX_GROUPS,
  OmBundleError,
  omChartTemplateDefaults,
  type OmTemplateDefaultValue,
} from '@odoo/addon-l10n-om';

const literal = (value: string | boolean): OmTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const account = (xmlid: string): OmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const country = (xmlid: string): OmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): OmBundleError => {
  try {
    run();
  } catch (error) {
    return error as OmBundleError;
  }
  throw new Error('expected the mapping to throw');
};

describe('omChartTemplateDefaults (l10n_om template_om.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(omChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_om_res_company, template_om.py:18-37
        accountFiscalCountryId: country('base.om'),
        bankAccountCodePrefix: literal('1000'),
        cashAccountCodePrefix: literal('1009'),
        transferAccountCodePrefix: literal('1001'),
        accountDefaultPosReceivableAccountId: account('om_account_100202'),
        incomeCurrencyExchangeAccountId: account('om_account_400301'),
        expenseCurrencyExchangeAccountId: account('om_account_500903'),
        accountJournalSuspenseAccountId: account('om_account_100102'),
        accountJournalEarlyPayDiscountLossAccountId: account('om_account_501107'),
        accountJournalEarlyPayDiscountGainAccountId: account('om_account_400304'),
        defaultCashDifferenceIncomeAccountId: account('om_account_400302'),
        defaultCashDifferenceExpenseAccountId: account('om_account_500909'),
        deferredExpenseAccountId: account('om_account_100416'),
        deferredRevenueAccountId: account('om_account_200401'),
        incomeAccountId: account('om_account_400101'),
        expenseAccountId: account('om_account_500101'),
        receivableAccountId: account('om_account_100201'),
        payableAccountId: account('om_account_200101'),
        accountStockValuationId: account('om_account_100502'),
        stockAccountProductionCostId: account('om_account_100505'),
      },
      accounts: {
        // _get_om_account_account, template_om.py:44-47
        om_account_100502: {
          accountStockExpenseId: account('om_account_500907'),
          accountStockVariationId: account('om_account_500905'),
        },
      },
    });
  });

  test('every xmlid target is a record of the OM bundle', () => {
    const defaults = omChartTemplateDefaults();
    const accountXmlids = new Set(OM_ACCOUNTS.map((row) => row.xmlid));
    const countryXmlids = new Set(
      OM_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = OM_ACCOUNTS.filter((row) => row.xmlid !== 'om_account_200101');
    const error = thrown(() => omChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(OmBundleError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account om_account_200101');
  });

  test('a chart account target missing from the bundle fails closed', () => {
    const withoutStockExpense = OM_ACCOUNTS.filter((row) => row.xmlid !== 'om_account_500907');
    const error = thrown(() => omChartTemplateDefaults(withoutStockExpense));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.om_account_100502.accountStockExpenseId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => omChartTemplateDefaults(OM_ACCOUNTS, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.om');
  });
});
