import { describe, expect, test } from 'bun:test';

import {
  AE_ACCOUNTS,
  AE_EMIRATES,
  AE_TAXES,
  AeTemplateError,
  aeChartTemplateDefaults,
  type AeTemplateDefaultValue,
} from '@odoo/addon-l10n-ae';

const literal = (value: string | boolean | number): AeTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const text = (value: { en_US?: string }): AeTemplateDefaultValue => ({ kind: 'text', value });
const account = (xmlid: string): AeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): AeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): AeTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): AeTemplateError => {
  try {
    run();
  } catch (error) {
    return error as AeTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('aeChartTemplateDefaults (l10n_ae template_ae.py)', () => {
  test('pins every default of the source with its xmlid target (Dubai fallback)', () => {
    expect(aeChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_ae_res_company, template_ae.py:15-46
        accountFiscalCountryId: country('base.ae'),
        bankAccountCodePrefix: literal('1601'),
        cashAccountCodePrefix: literal('105'),
        transferAccountCodePrefix: literal('1701'),
        accountDefaultPosReceivableAccountId: account('uae_account_150200'),
        incomeCurrencyExchangeAccountId: account('uae_account_510200'),
        expenseCurrencyExchangeAccountId: account('uae_account_430700'),
        accountJournalEarlyPayDiscountLossAccountId: account('uae_account_430800'),
        accountJournalEarlyPayDiscountGainAccountId: account('uae_account_510500'),
        accountSaleTaxId: tax('uae_sale_tax_5_dubai'),
        accountPurchaseTaxId: tax('uae_purchase_tax_5'),
        expenseAccountId: account('uae_account_400100'),
        incomeAccountId: account('uae_account_500100'),
        receivableAccountId: account('uae_account_150100'),
        payableAccountId: account('uae_account_230100'),
        taxCalculationRoundingMethod: literal('round_per_line'),
        accountStockValuationId: account('uae_account_120100'),
      },
      accounts: {
        // _get_ae_account_account, template_ae.py:88-102 (source order kept)
        uae_account_110800: {
          assetDepreciationAccountId: account('uae_account_110800'),
          assetExpenseAccountId: account('uae_account_424100'),
        },
        uae_account_111000: {
          assetDepreciationAccountId: account('uae_account_111000'),
          assetExpenseAccountId: account('uae_account_424200'),
        },
        uae_account_111200: {
          assetDepreciationAccountId: account('uae_account_111200'),
          assetExpenseAccountId: account('uae_account_424300'),
        },
        uae_account_110200: {
          assetDepreciationAccountId: account('uae_account_110200'),
          assetExpenseAccountId: account('uae_account_424400'),
        },
        uae_account_110300: {
          assetDepreciationAccountId: account('uae_account_110300'),
          assetExpenseAccountId: account('uae_account_424500'),
        },
        uae_account_110400: {
          assetDepreciationAccountId: account('uae_account_110400'),
          assetExpenseAccountId: account('uae_account_424600'),
        },
        uae_account_111600: {
          assetDepreciationAccountId: account('uae_account_111600'),
          assetExpenseAccountId: account('uae_account_424700'),
        },
        uae_account_110500: {
          assetDepreciationAccountId: account('uae_account_110500'),
          assetExpenseAccountId: account('uae_account_424800'),
        },
        uae_account_120100: {
          accountStockVariationId: account('uae_account_400100'),
        },
      },
      journals: {
        // _get_ae_account_journal, template_ae.py:48-69
        tax_adjustment: {
          name: text({ en_US: 'Tax Adjustments' }),
          code: literal('TA'),
          type: literal('general'),
          showOnDashboard: literal(true),
          sequence: literal(10),
        },
        ifrs16: {
          name: text({ en_US: 'IFRS 16' }),
          code: literal('IFRS'),
          type: literal('general'),
          showOnDashboard: literal(true),
          sequence: literal(11),
        },
        bank: { defaultAccountId: account('uae_account_160100') },
      },
      fiscalPositions: {
        // _get_ae_account_fiscal_position, template_ae.py:71-86
        account_fiscal_position_dubai: { sequence: literal(1) },
      },
    });
  });

  test('the company state selects the sale tax and the fiscal position', () => {
    for (const emirate of AE_EMIRATES) {
      const defaults = aeChartTemplateDefaults(emirate.stateCode);
      expect(defaults.company['accountSaleTaxId']).toEqual(tax(emirate.saleTaxXmlid));
      expect(defaults.fiscalPositions).toEqual({
        [emirate.fiscalPositionXmlid]: { sequence: literal(1) },
      });
    }
    expect(aeChartTemplateDefaults('XX').company['accountSaleTaxId']).toEqual(
      tax('uae_sale_tax_5_dubai'),
    );
  });

  test('every account and tax target is a record of the AE bundle', () => {
    const defaults = aeChartTemplateDefaults();
    const accountXmlids = new Set(AE_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(AE_TAXES.map((row) => row.xmlid));
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = AE_ACCOUNTS.filter((row) => row.xmlid !== 'uae_account_230100');
    const error = thrown(() => aeChartTemplateDefaults(null, withoutPayable));
    expect(error).toBeInstanceOf(AeTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account uae_account_230100');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutPurchase = AE_TAXES.filter((row) => row.xmlid !== 'uae_purchase_tax_5');
    const error = thrown(() => aeChartTemplateDefaults(null, AE_ACCOUNTS, withoutPurchase));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountPurchaseTaxId');
    expect(error.message).toContain('account.tax uae_purchase_tax_5');
  });

  test('a journal account target missing from the bundle fails closed', () => {
    const withoutBank = AE_ACCOUNTS.filter((row) => row.xmlid !== 'uae_account_160100');
    const error = thrown(() => aeChartTemplateDefaults(null, withoutBank));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('journal.bank.defaultAccountId');
  });
});
