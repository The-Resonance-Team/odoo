import { describe, expect, test } from 'bun:test';

import {
  SK_ACCOUNTS,
  SK_FISCAL_POSITIONS,
  SK_TAXES,
  SK_TAX_GROUPS,
  SkError,
  skChartTemplateDefaults,
  type SkTemplateDefaultValue,
} from '@odoo/addon-l10n-sk';

const literal = (value: string | boolean): SkTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): SkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): SkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): SkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});
const fiscalPosition = (xmlid: string): SkTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.fiscal.position',
  xmlid,
});

const thrown = (run: () => unknown): SkError => {
  try {
    run();
  } catch (error) {
    return error as SkError;
  }
  throw new Error('expected the mapping to throw');
};

describe('skChartTemplateDefaults (l10n_sk template_sk.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(skChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_sk_res_company, template_sk.py:16-39
        accountFiscalCountryId: country('base.sk'),
        bankAccountCodePrefix: literal('221'),
        cashAccountCodePrefix: literal('211'),
        transferAccountCodePrefix: literal('261'),
        incomeCurrencyExchangeAccountId: account('chart_sk_663000'),
        expenseCurrencyExchangeAccountId: account('chart_sk_563000'),
        accountJournalSuspenseAccountId: account('chart_sk_261000'),
        accountJournalEarlyPayDiscountLossAccountId: account('chart_sk_546000'),
        accountJournalEarlyPayDiscountGainAccountId: account('chart_sk_646000'),
        defaultCashDifferenceIncomeAccountId: account('chart_sk_668000'),
        defaultCashDifferenceExpenseAccountId: account('chart_sk_568000'),
        accountSaleTaxId: tax('vy_tuz_23'),
        accountPurchaseTaxId: tax('vs_tuz_23'),
        accountPurchaseReceiptFiscalPositionId: fiscalPosition('fiscal_position_template_4'),
        expenseAccountId: account('chart_sk_504000'),
        incomeAccountId: account('chart_sk_604000'),
        receivableAccountId: account('chart_sk_311000'),
        payableAccountId: account('chart_sk_321000'),
        accountStockValuationId: account('chart_sk_112000'),
      },
      accounts: {
        // _get_sk_account_account, template_sk.py:42-117
        chart_sk_112000: {
          accountStockExpenseId: account('chart_sk_568000'),
          accountStockVariationId: account('chart_sk_501000'),
        },
        chart_sk_012000: {
          assetDepreciationAccountId: account('chart_sk_072000'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_013000: {
          assetDepreciationAccountId: account('chart_sk_073000'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_014000: {
          assetDepreciationAccountId: account('chart_sk_074000'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_015000: {
          assetDepreciationAccountId: account('chart_sk_075000'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_019000: {
          assetDepreciationAccountId: account('chart_sk_079000'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_021000: {
          assetDepreciationAccountId: account('chart_sk_081000'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_022000: {
          assetDepreciationAccountId: account('chart_sk_082000'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_022100: {
          assetDepreciationAccountId: account('chart_sk_082100'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_022200: {
          assetDepreciationAccountId: account('chart_sk_082200'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_022300: {
          assetDepreciationAccountId: account('chart_sk_082300'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_022400: {
          assetDepreciationAccountId: account('chart_sk_082400'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_022500: {
          assetDepreciationAccountId: account('chart_sk_082500'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_022510: {
          assetDepreciationAccountId: account('chart_sk_082510'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_022900: {
          assetDepreciationAccountId: account('chart_sk_082900'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_025000: {
          assetDepreciationAccountId: account('chart_sk_085000'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_026000: {
          assetDepreciationAccountId: account('chart_sk_086000'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
        chart_sk_029000: {
          assetDepreciationAccountId: account('chart_sk_089000'),
          assetExpenseAccountId: account('chart_sk_551000'),
        },
      },
    });
  });

  test('every xmlid target is a record of the SK bundle', () => {
    const defaults = skChartTemplateDefaults();
    const accountXmlids = new Set(SK_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(SK_TAXES.map((row) => row.xmlid));
    const fiscalPositionXmlids = new Set(SK_FISCAL_POSITIONS.map((row) => row.xmlid));
    const countryXmlids = new Set(
      SK_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.fiscal.position') {
        expect(fiscalPositionXmlids.has(value.xmlid)).toBe(true);
      }
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = SK_ACCOUNTS.filter((row) => row.xmlid !== 'chart_sk_321000');
    const error = thrown(() => skChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(SkError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account chart_sk_321000');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = SK_TAXES.filter((row) => row.xmlid !== 'vy_tuz_23');
    const error = thrown(() => skChartTemplateDefaults(SK_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax vy_tuz_23');
  });

  test('a fiscal position target missing from the bundle fails closed', () => {
    const withoutSimplified = SK_FISCAL_POSITIONS.filter(
      (row) => row.xmlid !== 'fiscal_position_template_4',
    );
    const error = thrown(() =>
      skChartTemplateDefaults(SK_ACCOUNTS, SK_TAXES, SK_TAX_GROUPS, withoutSimplified),
    );
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountPurchaseReceiptFiscalPositionId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => skChartTemplateDefaults(SK_ACCOUNTS, SK_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.sk');
  });

  test('an account-mapping key missing from the bundle fails closed', () => {
    const without012 = SK_ACCOUNTS.filter((row) => row.xmlid !== 'chart_sk_012000');
    const error = thrown(() => skChartTemplateDefaults(without012));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('accounts.chart_sk_012000');
  });
});
