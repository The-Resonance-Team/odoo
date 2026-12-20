import { describe, expect, test } from 'bun:test';

import {
  AT_ACCOUNTS,
  AT_TAXES,
  AT_TAX_GROUPS,
  AtLoadError,
  atChartTemplateDefaults,
  type AtTemplateDefaultValue,
} from '@odoo/addon-l10n-at';

const literal = (value: string | boolean): AtTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): AtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): AtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): AtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): AtLoadError => {
  try {
    run();
  } catch (error) {
    return error as AtLoadError;
  }
  throw new Error('expected the mapping to throw');
};

describe('atChartTemplateDefaults (l10n_at template_at.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(atChartTemplateDefaults()).toEqual({
      visible: true,
      codeDigits: '4',
      company: {
        // template_at.py:29-30; both fields are columns of Company.
        externalReportLayoutId: {
          kind: 'ref',
          model: 'ir.ui.view',
          xmlid: 'l10n_din5008.external_layout_din5008',
        },
        paperformatId: {
          kind: 'ref',
          model: 'report.paperformat',
          xmlid: 'l10n_din5008.paperformat_euro_din',
        },
      },
      companyAccount: {
        // template_at.py:20-37; stored on the CompanyAccount sidecar.
        accountFiscalCountryId: country('base.at'),
        bankAccountCodePrefix: literal('280'),
        cashAccountCodePrefix: literal('270'),
        transferAccountCodePrefix: literal('288'),
        accountDefaultPosReceivableAccountId: account('chart_at_template_2099'),
        incomeCurrencyExchangeAccountId: account('chart_at_template_4860'),
        expenseCurrencyExchangeAccountId: account('chart_at_template_7860'),
        accountJournalEarlyPayDiscountLossAccountId: account('chart_at_template_5800'),
        accountJournalEarlyPayDiscountGainAccountId: account('chart_at_template_8350'),
        accountSaleTaxId: tax('account_tax_template_sales_20_code022'),
        accountPurchaseTaxId: tax('account_tax_template_purchase_20_code060'),
        incomeAccountId: account('chart_at_template_4000'),
        expenseAccountId: account('chart_at_template_5010'),
        receivableAccountId: account('chart_at_template_2000'),
        payableAccountId: account('chart_at_template_3300'),
        accountStockValuationId: account('chart_at_template_1600'),
      },
      accounts: {
        // template_at.py:48-55.
        chart_at_template_1600: {
          accountStockExpenseId: account('chart_at_template_5010'),
          accountStockVariationId: account('chart_at_template_5880'),
        },
      },
    });
  });

  test('every account and tax target is a record of the Austrian bundle', () => {
    const defaults = atChartTemplateDefaults();
    const accountXmlids = new Set(AT_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(AT_TAXES.map((row) => row.xmlid));
    const rows = [
      ...Object.values(defaults.companyAccount),
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutChart3300 = AT_ACCOUNTS.filter((row) => row.xmlid !== 'chart_at_template_3300');
    const error = thrown(() => atChartTemplateDefaults(withoutChart3300));
    expect(error).toBeInstanceOf(AtLoadError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('companyAccount.payableAccountId');
    expect(error.message).toContain('account.account chart_at_template_3300');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSale20 = AT_TAXES.filter(
      (row) => row.xmlid !== 'account_tax_template_sales_20_code022',
    );
    const error = thrown(() => atChartTemplateDefaults(AT_ACCOUNTS, withoutSale20));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('companyAccount.accountSaleTaxId');
    expect(error.message).toContain('account.tax account_tax_template_sales_20_code022');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => atChartTemplateDefaults(AT_ACCOUNTS, AT_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('companyAccount.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.at');
  });

  test('the AT tax groups evidence the Austrian country', () => {
    expect(AT_TAX_GROUPS.every((group) => group.countryCode === 'AT')).toBe(true);
  });
});
