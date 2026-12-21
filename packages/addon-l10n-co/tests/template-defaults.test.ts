import { describe, expect, test } from 'bun:test';

import {
  CO_ACCOUNTS,
  CO_TAXES,
  CO_TAX_GROUPS,
  CoLoadError,
  coChartTemplateDefaults,
  type CoTemplateDefaultValue,
} from '@odoo/addon-l10n-co';

const literal = (value: string | boolean): CoTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): CoTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): CoTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): CoTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): CoLoadError => {
  try {
    run();
  } catch (error) {
    return error as CoLoadError;
  }
  throw new Error('expected the mapping to throw');
};

describe('coChartTemplateDefaults (l10n_co template_co.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(coChartTemplateDefaults()).toEqual({
      codeDigits: '0',
      company: {
        // _get_co_res_company, template_co.py:19-43
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.co'),
        bankAccountCodePrefix: literal('1110'),
        cashAccountCodePrefix: literal('1105'),
        transferAccountCodePrefix: literal('1115'),
        accountDefaultPosReceivableAccountId: account('co_puc_130507'),
        incomeCurrencyExchangeAccountId: account('co_puc_421005'),
        expenseCurrencyExchangeAccountId: account('co_puc_530505'),
        accountJournalEarlyPayDiscountLossAccountId: account('co_puc_530535'),
        accountJournalEarlyPayDiscountGainAccountId: account('co_puc_421040'),
        accountSaleTaxId: tax('l10n_co_tax_8'),
        accountPurchaseTaxId: tax('l10n_co_tax_1'),
        defaultCashDifferenceIncomeAccountId: account('co_puc_428000'),
        defaultCashDifferenceExpenseAccountId: account('co_puc_532000'),
        deferredExpenseAccountId: account('co_puc_170500'),
        deferredRevenueAccountId: account('co_puc_270505'),
        expenseAccountId: account('co_puc_610000'),
        incomeAccountId: account('co_puc_413500'),
        receivableAccountId: account('co_puc_130500'),
        payableAccountId: account('co_puc_220500'),
        downpaymentAccountId: account('co_puc_280500'),
        withholdingTaxBaseAccountId: account('co_puc_236500'),
        accountStockValuationId: account('co_puc_140500'),
        accountProductionWipAccountId: account('co_puc_141000'),
        accountProductionWipOverheadAccountId: account('co_puc_730000'),
      },
      accounts: {
        // _get_co_account_account, template_co.py:49-62
        co_puc_140500: {
          accountStockExpenseId: account('co_puc_621000'),
          accountStockVariationId: account('co_puc_146501'),
        },
        co_puc_150405: {
          assetDepreciationAccountId: account('co_puc_150405'),
          assetExpenseAccountId: account('co_puc_514510'),
        },
        co_puc_150410: {
          assetDepreciationAccountId: account('co_puc_150410'),
          assetExpenseAccountId: account('co_puc_514510'),
        },
        co_puc_150800: {
          assetDepreciationAccountId: account('co_puc_150800'),
          assetExpenseAccountId: account('co_puc_514510'),
        },
        co_puc_151200: {
          assetDepreciationAccountId: account('co_puc_151200'),
          assetExpenseAccountId: account('co_puc_513510'),
        },
        co_puc_152000: {
          assetDepreciationAccountId: account('co_puc_152000'),
          assetExpenseAccountId: account('co_puc_519530'),
        },
        co_puc_152400: {
          assetDepreciationAccountId: account('co_puc_152400'),
          assetExpenseAccountId: account('co_puc_519530'),
        },
        co_puc_152800: {
          assetDepreciationAccountId: account('co_puc_152800'),
          assetExpenseAccountId: account('co_puc_519530'),
        },
        co_puc_154000: {
          assetDepreciationAccountId: account('co_puc_154000'),
          assetExpenseAccountId: account('co_puc_524540'),
        },
      },
    });
  });

  test('every xmlid target is a record of the CO bundle', () => {
    const defaults = coChartTemplateDefaults();
    const accountXmlids = new Set(CO_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(CO_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      CO_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const without = CO_ACCOUNTS.filter((row) => row.xmlid !== 'co_puc_220500');
    const error = thrown(() => coChartTemplateDefaults(without));
    expect(error).toBeInstanceOf(CoLoadError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account co_puc_220500');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const without = CO_TAXES.filter((row) => row.xmlid !== 'l10n_co_tax_1');
    const error = thrown(() => coChartTemplateDefaults(CO_ACCOUNTS, without));
    expect(error).toBeInstanceOf(CoLoadError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountPurchaseTaxId');
    expect(error.message).toContain('account.tax l10n_co_tax_1');
  });

  test('a country target missing from the bundle fails closed', () => {
    const error = thrown(() => coChartTemplateDefaults(CO_ACCOUNTS, CO_TAXES, []));
    expect(error).toBeInstanceOf(CoLoadError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.co');
  });

  test('an account-row target missing from the bundle fails closed', () => {
    const without = CO_ACCOUNTS.filter((row) => row.xmlid !== 'co_puc_524540');
    const error = thrown(() => coChartTemplateDefaults(without));
    expect(error).toBeInstanceOf(CoLoadError);
    expect(error.message).toContain('account.co_puc_154000.assetExpenseAccountId');
    expect(error.message).toContain('account.account co_puc_524540');
  });
});
