import { describe, expect, test } from 'bun:test';

import {
  MZ_ACCOUNTS,
  MZ_TAX_GROUPS,
  MZ_TAXES,
  MzDataError,
  mzChartTemplateDefaults,
  type MzTemplateDefaultValue,
} from '@odoo/addon-l10n-mz';

const literal = (value: string | boolean): MzTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): MzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): MzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): MzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): MzDataError => {
  try {
    run();
  } catch (error) {
    return error as MzDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('mzChartTemplateDefaults (l10n_mz template_mz.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(mzChartTemplateDefaults()).toEqual({
      codeDigits: '7',
      company: {
        // _get_mz_res_company, template_mz.py:18-34
        accountFiscalCountryId: country('base.mz'),
        bankAccountCodePrefix: literal('12'),
        cashAccountCodePrefix: literal('11'),
        transferAccountCodePrefix: literal('456'),
        accountDefaultPosReceivableAccountId: account('l10n_mz_account_413'),
        incomeCurrencyExchangeAccountId: account('l10n_mz_account_7841'),
        expenseCurrencyExchangeAccountId: account('l10n_mz_account_6941'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_mz_account_695'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_mz_account_785'),
        accountSaleTaxId: tax('vat_sale_16'),
        accountPurchaseTaxId: tax('vat_purch_16_inventories'),
        expenseAccountId: account('l10n_mz_account_61161'),
        incomeAccountId: account('l10n_mz_account_711'),
        receivableAccountId: account('l10n_mz_account_411'),
        payableAccountId: account('l10n_mz_account_421'),
      },
    });
  });

  test('every xmlid target is a record of the MZ bundle', () => {
    const defaults = mzChartTemplateDefaults();
    const accountXmlids = new Set(MZ_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(MZ_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      MZ_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutReceivable = MZ_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_mz_account_411');
    const error = thrown(() => mzChartTemplateDefaults(withoutReceivable));
    expect(error).toBeInstanceOf(MzDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.receivableAccountId');
    expect(error.message).toContain('account.account l10n_mz_account_411');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleVat = MZ_TAXES.filter((row) => row.xmlid !== 'vat_sale_16');
    const error = thrown(() => mzChartTemplateDefaults(MZ_ACCOUNTS, withoutSaleVat));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax vat_sale_16');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => mzChartTemplateDefaults(MZ_ACCOUNTS, MZ_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.mz');
  });
});
