import { describe, expect, test } from 'bun:test';

import {
  PK_ACCOUNTS,
  PK_TAXES,
  PK_TAX_GROUPS,
  PkError,
  pkAccountParentXmlid,
  pkChartTemplateDefaults,
  type PkTemplateDefaultValue,
} from '../index';

const literal = (value: string | number | boolean): PkTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const account = (xmlid: string): PkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): PkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): PkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): PkError => {
  try {
    run();
  } catch (error) {
    return error as PkError;
  }
  throw new Error('expected the mapping to throw');
};

describe('pkChartTemplateDefaults (l10n_pk template_pk.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(pkChartTemplateDefaults()).toEqual({
      // _get_pk_template_data, template_pk.py:9-13
      codeDigits: '7',
      // _get_pk_res_company, template_pk.py:15-45
      company: {
        accountFiscalCountryId: country('base.pk'),
        bankAccountCodePrefix: literal('12501'),
        cashAccountCodePrefix: literal('12501'),
        transferAccountId: account('l10n_pk_1250500'),
        accountDefaultPosReceivableAccountId: account('l10n_pk_1221100'),
        accountJournalSuspenseAccountId: account('l10n_pk_1250400'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_pk_8130100'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_pk_7110300'),
        defaultCashDifferenceIncomeAccountId: account('l10n_pk_7110400'),
        defaultCashDifferenceExpenseAccountId: account('l10n_pk_8130200'),
        incomeCurrencyExchangeAccountId: account('l10n_pk_7110600'),
        expenseCurrencyExchangeAccountId: account('l10n_pk_6310200'),
        deferredExpenseAccountId: account('l10n_pk_1234000'),
        deferredRevenueAccountId: account('l10n_pk_2110500'),
        accountDiscountExpenseAllocationId: account('l10n_pk_4110300'),
        accountProductionWipAccountId: account('l10n_pk_1210200'),
        fiscalyearLastMonth: literal('6'),
        fiscalyearLastDay: literal(30),
        accountSaleTaxId: tax('pk_sales_tax_gst_18'),
        accountPurchaseTaxId: tax('pk_purchase_tax_gst_18'),
        incomeAccountId: account('l10n_pk_4110100'),
        expenseAccountId: account('l10n_pk_6110100'),
        receivableAccountId: account('l10n_pk_1220100'),
        payableAccountId: account('l10n_pk_2110100'),
        accountStockValuationId: account('l10n_pk_1210100'),
      },
      // _get_pk_account_account, template_pk.py:54-69
      accounts: {
        l10n_pk_1110300: {
          assetDepreciationAccountId: account('l10n_pk_1110400'),
          assetExpenseAccountId: account('l10n_pk_8110300'),
        },
        l10n_pk_1110500: {
          assetDepreciationAccountId: account('l10n_pk_1110600'),
          assetExpenseAccountId: account('l10n_pk_8110500'),
        },
        l10n_pk_1110700: {
          assetDepreciationAccountId: account('l10n_pk_1110800'),
          assetExpenseAccountId: account('l10n_pk_8110700'),
        },
        l10n_pk_1110900: {
          assetDepreciationAccountId: account('l10n_pk_1111000'),
          assetExpenseAccountId: account('l10n_pk_8110900'),
        },
        l10n_pk_1111100: {
          assetDepreciationAccountId: account('l10n_pk_1111200'),
          assetExpenseAccountId: account('l10n_pk_8111400'),
        },
        l10n_pk_1111300: {
          assetDepreciationAccountId: account('l10n_pk_1111400'),
          assetExpenseAccountId: account('l10n_pk_8111300'),
        },
        l10n_pk_1111500: {
          assetDepreciationAccountId: account('l10n_pk_1111600'),
          assetExpenseAccountId: account('l10n_pk_8111500'),
        },
        l10n_pk_1111700: {
          assetDepreciationAccountId: account('l10n_pk_1111800'),
          assetExpenseAccountId: account('l10n_pk_8111700'),
        },
        l10n_pk_1120100: {
          assetDepreciationAccountId: account('l10n_pk_1120200'),
          assetExpenseAccountId: account('l10n_pk_8120100'),
        },
        l10n_pk_1210100: {
          accountStockVariationId: account('l10n_pk_6110100'),
        },
      },
    });
  });

  test('every xmlid target is a record of the PK bundle', () => {
    const defaults = pkChartTemplateDefaults();
    const accountXmlids = new Set(PK_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(PK_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      PK_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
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
    const withoutPayable = PK_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_pk_2110100');
    const error = thrown(() => pkChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(PkError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account l10n_pk_2110100');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = PK_TAXES.filter((row) => row.xmlid !== 'pk_sales_tax_gst_18');
    const error = thrown(() => pkChartTemplateDefaults(PK_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax pk_sales_tax_gst_18');
  });

  test('a chart-account target missing from the bundle fails closed', () => {
    const withoutExpense = PK_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_pk_8110300');
    const error = thrown(() => pkChartTemplateDefaults(withoutExpense));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.l10n_pk_1110300.assetExpenseAccountId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => pkChartTemplateDefaults(PK_ACCOUNTS, PK_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.pk');
  });
});

describe('pkAccountParentXmlid (template_pk.py:47-52)', () => {
  test('maps the 12501 prefix under the PK template', () => {
    expect(pkAccountParentXmlid('12501', 'pk')).toBe('l10n_pk_group_125');
  });

  test('returns null for other prefixes and templates', () => {
    // The PK branch is a plain dict .get: no super fallback for other prefixes.
    expect(pkAccountParentXmlid('12502', 'pk')).toBeNull();
    // Another template falls through to super, which the caller owns.
    expect(pkAccountParentXmlid('12501', 'vn')).toBeNull();
  });
});
