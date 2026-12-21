import { describe, expect, test } from 'bun:test';

import {
  KZ_ACCOUNTS,
  KZ_TAXES,
  KZ_TAX_GROUPS,
  KzTemplateError,
  kzAccountCode,
  kzChartTemplateDefaults,
  type KzTemplateDefaultValue,
} from '@odoo/addon-l10n-kz';

const literal = (value: string | boolean): KzTemplateDefaultValue => ({ kind: 'literal', value });
const text = (value: { en_US?: string; ru?: string }): KzTemplateDefaultValue => ({
  kind: 'text',
  value,
});
const account = (xmlid: string): KzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): KzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): KzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): KzTemplateError => {
  try {
    run();
  } catch (error) {
    return error as KzTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('kzChartTemplateDefaults (l10n_kz template_kz.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(kzChartTemplateDefaults()).toEqual({
      codeDigits: '4',
      company: {
        // _get_kz_res_company, template_kz.py:15-36
        accountFiscalCountryId: country('base.kz'),
        bankAccountCodePrefix: literal('103'),
        cashAccountCodePrefix: literal('101'),
        transferAccountCodePrefix: literal('102'),
        incomeCurrencyExchangeAccountId: account('kz6250'),
        expenseCurrencyExchangeAccountId: account('kz7430'),
        accountJournalEarlyPayDiscountLossAccountId: account('kz7481'),
        accountJournalEarlyPayDiscountGainAccountId: account('kz6291'),
        defaultCashDifferenceIncomeAccountId: account('kz6210'),
        defaultCashDifferenceExpenseAccountId: account('kz7410'),
        accountSaleTaxId: tax('l10n_kz_tax_vat_12_sale'),
        accountPurchaseTaxId: tax('l10n_kz_tax_vat_12_purchase'),
        incomeAccountId: account('kz6010'),
        expenseAccountId: account('kz7010'),
        receivableAccountId: account('kz1210'),
        payableAccountId: account('kz3310'),
      },
      journals: {
        // _get_kz_account_journal, template_kz.py:38-47
        cash: {
          name: text({ en_US: 'Cash', ru: 'Денежные средства' }),
          type: literal('cash'),
          defaultAccountId: account('kz1010'),
        },
        bank: { defaultAccountId: account('kz1030') },
      },
    });
  });

  test('every xmlid target is a record of the KZ bundle', () => {
    const defaults = kzChartTemplateDefaults();
    const accountXmlids = new Set(KZ_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(KZ_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      KZ_TAX_GROUPS.flatMap((row) =>
        row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [],
      ),
    );
    const values = [
      ...Object.values(defaults.company),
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
    const withoutKz3310 = KZ_ACCOUNTS.filter((row) => row.xmlid !== 'kz3310');
    const error = thrown(() => kzChartTemplateDefaults(withoutKz3310));
    expect(error).toBeInstanceOf(KzTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account kz3310');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = KZ_TAXES.filter((row) => row.xmlid !== 'l10n_kz_tax_vat_12_sale');
    const error = thrown(() => kzChartTemplateDefaults(KZ_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax l10n_kz_tax_vat_12_sale');
  });

  test('a journal account target missing from the bundle fails closed', () => {
    const withoutKz1010 = KZ_ACCOUNTS.filter((row) => row.xmlid !== 'kz1010');
    const error = thrown(() => kzChartTemplateDefaults(withoutKz1010));
    expect(error.message).toContain('journal.cash.defaultAccountId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => kzChartTemplateDefaults(KZ_ACCOUNTS, KZ_TAXES, []));
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.kz');
  });
});

describe('kzAccountCode', () => {
  test('pads to the 4 code digits on the right with zeros', () => {
    expect(kzAccountCode('1000')).toBe('1000');
    expect(kzAccountCode('101')).toBe('1010');
    expect(kzAccountCode('10')).toBe('1000');
    expect(kzAccountCode('12345')).toBe('12345');
  });

  test('inactive accounts keep their raw code (chart_template.py:462)', () => {
    expect(kzAccountCode('101', false)).toBe('101');
  });
});
