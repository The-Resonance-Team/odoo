import { describe, expect, test } from 'bun:test';

import {
  MM_ACCOUNTS,
  MM_TAXES,
  MM_TAX_GROUPS,
  MmLoadError,
  mmChartTemplateDefaults,
  type MmTemplateDefaultValue,
} from '@odoo/addon-l10n-mm';

const literal = (value: string | boolean): MmTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): MmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): MmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): MmTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): MmLoadError => {
  try {
    run();
  } catch (error) {
    return error as MmLoadError;
  }
  throw new Error('expected the mapping to throw');
};

describe('mmChartTemplateDefaults (l10n_mm template_mm.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(mmChartTemplateDefaults()).toEqual({
      codeDigits: '4',
      company: {
        // _get_mm_res_company, template_mm.py:15-43.
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.mm'),
        bankAccountCodePrefix: literal('1030'),
        cashAccountCodePrefix: literal('1010'),
        transferAccountCodePrefix: literal('1050'),
        receivableAccountId: account('l10n_mm_account_1105'),
        payableAccountId: account('l10n_mm_account_2005'),
        accountDefaultPosReceivableAccountId: account('l10n_mm_account_1110'),
        incomeCurrencyExchangeAccountId: account('l10n_mm_account_7025'),
        expenseCurrencyExchangeAccountId: account('l10n_mm_account_8000'),
        accountJournalSuspenseAccountId: account('l10n_mm_account_1040'),
        defaultCashDifferenceIncomeAccountId: account('l10n_mm_account_7030'),
        defaultCashDifferenceExpenseAccountId: account('l10n_mm_account_8010'),
        accountSaleTaxId: tax('l10n_mm_account_tax_sale_5_commercial_tax'),
        accountPurchaseTaxId: tax('l10n_mm_account_tax_purchase_5_commercial_tax'),
        incomeAccountId: account('l10n_mm_account_4005'),
        expenseAccountId: account('l10n_mm_account_6095'),
        transferAccountId: account('l10n_mm_account_1050'),
        accountStockValuationId: account('l10n_mm_account_1305'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_mm_account_7035'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_mm_account_8015'),
        deferredRevenueAccountId: account('l10n_mm_account_2110'),
        deferredExpenseAccountId: account('l10n_mm_account_1520'),
      },
      accounts: {
        // _get_mm_account_account, template_mm.py:51-58.
        l10n_mm_account_1305: {
          accountStockExpenseId: account('l10n_mm_account_5000'),
          accountStockVariationId: account('l10n_mm_account_5100'),
        },
      },
      journals: {
        // _get_mm_account_journal, template_mm.py:45-49.
        bank: { defaultAccountId: account('l10n_mm_account_1030') },
      },
    });
  });

  test('every xmlid target is a record of the MM bundle', () => {
    const defaults = mmChartTemplateDefaults();
    const accountXmlids = new Set(MM_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(MM_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      MM_TAX_GROUPS.map((row) => `base.${row.countryCode?.toLowerCase()}`),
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
    const withoutPayable = MM_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_mm_account_2005');
    const error = thrown(() => mmChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(MmLoadError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account l10n_mm_account_2005');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = MM_TAXES.filter(
      (row) => row.xmlid !== 'l10n_mm_account_tax_sale_5_commercial_tax',
    );
    const error = thrown(() => mmChartTemplateDefaults(MM_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax l10n_mm_account_tax_sale_5_commercial_tax');
  });

  test('a journal account target missing from the bundle fails closed', () => {
    const withoutBank = MM_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_mm_account_1030');
    const error = thrown(() => mmChartTemplateDefaults(withoutBank));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('journal.bank.defaultAccountId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => mmChartTemplateDefaults(MM_ACCOUNTS, MM_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.mm');
  });
});
