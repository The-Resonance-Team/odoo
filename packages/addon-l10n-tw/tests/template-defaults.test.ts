import { describe, expect, test } from 'bun:test';

import {
  TW_ACCOUNTS,
  TW_TAXES,
  TW_TAX_GROUPS,
  TwDataError,
  twChartTemplateDefaults,
  type TwTemplateDefaultValue,
} from '@odoo/addon-l10n-tw';

const literal = (value: string | boolean): TwTemplateDefaultValue => ({ kind: 'literal', value });
const text = (value: { en_US?: string; zh_TW?: string }): TwTemplateDefaultValue => ({
  kind: 'text',
  value,
});
const account = (xmlid: string): TwTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): TwTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): TwTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): TwDataError => {
  try {
    run();
  } catch (error) {
    return error as TwDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('twChartTemplateDefaults (l10n_tw template_tw.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(twChartTemplateDefaults()).toEqual({
      codeDigits: '4',
      company: {
        // _get_tw_res_company, template_tw.py:15-47
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.tw'),
        bankAccountCodePrefix: literal('1100'),
        cashAccountCodePrefix: literal('1101'),
        transferAccountCodePrefix: literal('1103'),
        accountJournalSuspenseAccountId: account('l10n_tw_account_1102'),
        transferAccountId: account('l10n_tw_account_1103'),
        deferredExpenseAccountId: account('l10n_tw_account_1411'),
        deferredRevenueAccountId: account('l10n_tw_account_2141'),
        accountDefaultPosReceivableAccountId: account('l10n_tw_account_1157'),
        incomeCurrencyExchangeAccountId: account('l10n_tw_account_7171'),
        expenseCurrencyExchangeAccountId: account('l10n_tw_account_7541'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_tw_account_4821'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_tw_account_7191'),
        defaultCashDifferenceIncomeAccountId: account('l10n_tw_account_7181'),
        defaultCashDifferenceExpenseAccountId: account('l10n_tw_account_7561'),
        accountSaleTaxId: tax('l10n_tw_tax_sale_5_tr_vat'),
        accountPurchaseTaxId: tax('l10n_tw_tax_purchase_5_vat_pc_uid'),
        expenseAccountId: account('l10n_tw_account_5601'),
        incomeAccountId: account('l10n_tw_account_4111'),
        receivableAccountId: account('l10n_tw_account_1156'),
        payableAccountId: account('l10n_tw_account_2171'),
        accountProductionWipAccountId: account('l10n_tw_account_1314'),
        accountProductionWipOverheadAccountId: account('l10n_tw_account_5601'),
        taxCalculationRoundingMethod: literal('round_globally'),
        accountStockValuationId: account('l10n_tw_account_1315'),
        stockAccountProductionCostId: account('l10n_tw_account_5101'),
      },
      accounts: {
        // _get_tw_account_account, template_tw.py:62-68
        l10n_tw_account_1315: {
          accountStockVariationId: account('l10n_tw_account_5101'),
        },
      },
      journals: {
        // _get_tw_account_journal, template_tw.py:49-60
        bank: { defaultAccountId: account('l10n_tw_account_1100') },
        cash: {
          name: text({ en_US: 'Cash', zh_TW: '現金' }),
          type: literal('cash'),
          defaultAccountId: account('l10n_tw_account_1101'),
        },
      },
    });
  });

  test('every xmlid target is a record of the TW bundle', () => {
    const defaults = twChartTemplateDefaults();
    const accountXmlids = new Set(TW_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(TW_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      TW_TAX_GROUPS.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    );
    const values = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of values) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const accounts = TW_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_tw_account_1102');
    const error = thrown(() => twChartTemplateDefaults(accounts));
    expect(error).toBeInstanceOf(TwDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountJournalSuspenseAccountId');
    expect(error.message).toContain('account.account l10n_tw_account_1102');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const taxes = TW_TAXES.filter((row) => row.xmlid !== 'l10n_tw_tax_sale_5_tr_vat');
    const error = thrown(() => twChartTemplateDefaults(TW_ACCOUNTS, taxes));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax l10n_tw_tax_sale_5_tr_vat');
  });

  test('a journal account target missing from the bundle fails closed', () => {
    const accounts = TW_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_tw_account_1100');
    const error = thrown(() => twChartTemplateDefaults(accounts));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('journal.bank.defaultAccountId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => twChartTemplateDefaults(TW_ACCOUNTS, TW_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.tw');
  });
});
