import { describe, expect, test } from 'bun:test';

import {
  VN_ACCOUNTS,
  VN_TAX_GROUPS,
  VN_TAXES,
  VnLoadError,
  vnChartTemplateDefaults,
  type VnTemplateDefaultValue,
} from '@odoo/addon-l10n-vn';

const literal = (value: string | boolean): VnTemplateDefaultValue => ({ kind: 'literal', value });
const text = (value: { en_US?: string; vi_VN?: string }): VnTemplateDefaultValue => ({
  kind: 'text',
  value,
});
const account = (xmlid: string): VnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): VnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): VnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): VnLoadError => {
  try {
    run();
  } catch (error) {
    return error as VnLoadError;
  }
  throw new Error('expected the mapping to throw');
};

describe('vnChartTemplateDefaults (l10n_vn template_vn.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(vnChartTemplateDefaults()).toEqual({
      codeDigits: '3',
      company: {
        // _get_vn_res_company, template_vn.py:19-46
        displayInvoiceAmountTotalWords: literal(true),
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.vn'),
        bankAccountCodePrefix: literal('1121'),
        cashAccountCodePrefix: literal('1111'),
        transferAccountCodePrefix: literal('113'),
        accountDefaultPosReceivableAccountId: account('chart1311'),
        incomeCurrencyExchangeAccountId: account('chart515'),
        expenseCurrencyExchangeAccountId: account('chart635'),
        accountJournalEarlyPayDiscountLossAccountId: account('chart635'),
        accountJournalEarlyPayDiscountGainAccountId: account('chart515'),
        accountSaleTaxId: tax('tax_sale_vat10'),
        accountPurchaseTaxId: tax('tax_purchase_vat10'),
        transferAccountId: account('chart1131'),
        expenseAccountId: account('chart632'),
        incomeAccountId: account('chart5111'),
        receivableAccountId: account('chart1311'),
        payableAccountId: account('chart3311'),
        deferredExpenseAccountId: account('chart2421'),
        deferredRevenueAccountId: account('chart33871'),
        accountProductionWipAccountId: account('chart1541'),
        defaultCashDifferenceIncomeAccountId: account('chart711'),
        defaultCashDifferenceExpenseAccountId: account('chart811'),
        taxCalculationRoundingMethod: literal('round_per_line'),
        accountStockValuationId: account('chart152'),
        accountJournalSuspenseAccountId: account('chart1121'),
      },
      accounts: {
        // _get_vn_account_account, template_vn.py:49-55
        chart152: { accountStockVariationId: account('chart632') },
      },
      journals: {
        // _get_vn_account_journal, template_vn.py:57-65
        bank: { defaultAccountId: account('chart112') },
        cash: {
          name: text({ en_US: 'Cash' }),
          type: literal('cash'),
          defaultAccountId: account('chart1111'),
        },
      },
    });
  });

  test('every xmlid target is a record of the VN bundle', () => {
    const defaults = vnChartTemplateDefaults();
    const accountXmlids = new Set(VN_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(VN_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      VN_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutChart3311 = VN_ACCOUNTS.filter((row) => row.xmlid !== 'chart3311');
    const error = thrown(() => vnChartTemplateDefaults(withoutChart3311));
    expect(error).toBeInstanceOf(VnLoadError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account chart3311');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleVat10 = VN_TAXES.filter((row) => row.xmlid !== 'tax_sale_vat10');
    const error = thrown(() => vnChartTemplateDefaults(VN_ACCOUNTS, withoutSaleVat10));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tax_sale_vat10');
  });

  test('a journal account target missing from the bundle fails closed', () => {
    const withoutChart112 = VN_ACCOUNTS.filter((row) => row.xmlid !== 'chart112');
    const error = thrown(() => vnChartTemplateDefaults(withoutChart112));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('journal.bank.defaultAccountId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => vnChartTemplateDefaults(VN_ACCOUNTS, VN_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.vn');
  });
});
