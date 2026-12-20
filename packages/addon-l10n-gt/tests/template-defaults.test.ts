import { describe, expect, test } from 'bun:test';

import {
  GT_ACCOUNTS,
  GT_TAXES,
  GT_TAX_GROUPS,
  GtError,
  gtChartTemplateDefaults,
  type GtTemplateDefaultValue,
} from '@odoo/addon-l10n-gt';

const literal = (value: string): GtTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): GtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): GtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): GtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): GtError => {
  try {
    run();
  } catch (error) {
    return error as GtError;
  }
  throw new Error('expected the mapping to throw');
};

describe('gtChartTemplateDefaults (l10n_gt template_gt.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(gtChartTemplateDefaults()).toEqual({
      codeDigits: '9',
      company: {
        // _get_gt_res_company, template_gt.py:15-41
        accountFiscalCountryId: country('base.gt'),
        bankAccountCodePrefix: literal('1.0.01.0'),
        cashAccountCodePrefix: literal('1.0.02.0'),
        transferAccountCodePrefix: literal('1.0.03.01'),
        accountDefaultPosReceivableAccountId: account('cta110205'),
        incomeCurrencyExchangeAccountId: account('cta420101'),
        expenseCurrencyExchangeAccountId: account('cta710101'),
        accountDiscountExpenseAllocationId: account('cta410102'),
        accountDiscountIncomeAllocationId: account('cta420102'),
        accountSaleTaxId: tax('impuestos_plantilla_iva_por_pagar'),
        accountPurchaseTaxId: tax('impuestos_plantilla_iva_por_cobrar'),
        deferredExpenseAccountId: account('cta130201'),
        deferredRevenueAccountId: account('cta230101'),
        incomeAccountId: account('cta410101'),
        expenseAccountId: account('cta510101'),
        receivableAccountId: account('cta110201'),
        payableAccountId: account('cta210101'),
        downpaymentAccountId: account('cta230101'),
        accountStockValuationId: account('cta140101'),
        accountProductionWipAccountId: account('cta140201'),
        accountProductionWipOverheadAccountId: account('cta140202'),
      },
      accounts: {
        // _get_gt_account_account, template_gt.py:43-58
        cta120102: {
          assetDepreciationAccountId: account('cta120201'),
          assetExpenseAccountId: account('cta680101'),
        },
        cta120104: {
          assetDepreciationAccountId: account('cta120201'),
          assetExpenseAccountId: account('cta680101'),
        },
        cta120105: {
          assetDepreciationAccountId: account('cta120201'),
          assetExpenseAccountId: account('cta680101'),
        },
        cta120106: {
          assetDepreciationAccountId: account('cta120201'),
          assetExpenseAccountId: account('cta680101'),
        },
        cta120107: {
          assetDepreciationAccountId: account('cta120201'),
          assetExpenseAccountId: account('cta680101'),
        },
        cta120108: {
          assetDepreciationAccountId: account('cta120201'),
          assetExpenseAccountId: account('cta680101'),
        },
        cta120109: {
          assetDepreciationAccountId: account('cta120201'),
          assetExpenseAccountId: account('cta680101'),
        },
        cta120110: {
          assetDepreciationAccountId: account('cta120201'),
          assetExpenseAccountId: account('cta680101'),
        },
        cta140101: {
          accountStockExpenseId: account('cta510101'),
          accountStockVariationId: account('cta640101'),
        },
      },
    });
  });

  test('every xmlid target is a record of the GT bundle', () => {
    const defaults = gtChartTemplateDefaults();
    const values = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    const accountXmlids = new Set(GT_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(GT_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      GT_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    for (const value of values) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
    for (const key of Object.keys(defaults.accounts)) {
      expect(accountXmlids.has(key)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPosReceivable = GT_ACCOUNTS.filter((row) => row.xmlid !== 'cta110205');
    const error = thrown(() => gtChartTemplateDefaults(withoutPosReceivable));
    expect(error).toBeInstanceOf(GtError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountDefaultPosReceivableAccountId');
    expect(error.message).toContain('account.account cta110205');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = GT_TAXES.filter(
      (row) => row.xmlid !== 'impuestos_plantilla_iva_por_pagar',
    );
    const error = thrown(() => gtChartTemplateDefaults(GT_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax impuestos_plantilla_iva_por_pagar');
  });

  test('an account row key missing from the bundle fails closed', () => {
    const withoutCta120102 = GT_ACCOUNTS.filter((row) => row.xmlid !== 'cta120102');
    const error = thrown(() => gtChartTemplateDefaults(withoutCta120102));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.cta120102');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => gtChartTemplateDefaults(GT_ACCOUNTS, GT_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.gt');
  });
});
