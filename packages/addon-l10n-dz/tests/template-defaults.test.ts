import { describe, expect, test } from 'bun:test';

import {
  DZ_ACCOUNTS,
  DZ_CODE_DIGITS,
  DZ_TAXES,
  DZ_TAX_GROUPS,
  DzError,
  dzAccountCode,
  dzChartTemplateDefaults,
  type DzTemplateDefaultValue,
} from '@odoo/addon-l10n-dz';

const literal = (value: string | boolean): DzTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): DzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): DzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): DzTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): DzError => {
  try {
    run();
  } catch (error) {
    return error as DzError;
  }
  throw new Error('expected the mapping to throw');
};

describe('dzChartTemplateDefaults (l10n_dz template_dz.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(dzChartTemplateDefaults()).toEqual({
      codeDigits: 6,
      company: {
        // _get_dz_res_company, template_dz.py:15-39
        displayInvoiceAmountTotalWords: literal(true),
        accountFiscalCountryId: country('base.dz'),
        bankAccountCodePrefix: literal('512'),
        cashAccountCodePrefix: literal('53'),
        transferAccountCodePrefix: literal('58'),
        accountDefaultPosReceivableAccountId: account('l10n_dz_412'),
        incomeCurrencyExchangeAccountId: account('l10n_dz_766'),
        expenseCurrencyExchangeAccountId: account('l10n_dz_666'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_dz_709'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_dz_609'),
        defaultCashDifferenceIncomeAccountId: account('l10n_dz_758'),
        defaultCashDifferenceExpenseAccountId: account('l10n_dz_657'),
        accountSaleTaxId: tax('l10n_dz_vat_sale_19_prod'),
        accountPurchaseTaxId: tax('l10n_dz_vat_purchase_19'),
        expenseAccountId: account('l10n_dz_600'),
        incomeAccountId: account('l10n_dz_700'),
        receivableAccountId: account('l10n_dz_413'),
        payableAccountId: account('l10n_dz_401'),
        accountStockValuationId: account('l10n_dz_31'),
      },
      accounts: {
        // _get_dz_account_account, template_dz.py:41-48
        l10n_dz_31: {
          accountStockExpenseId: account('l10n_dz_601'),
          accountStockVariationId: account('l10n_dz_603'),
        },
      },
    });
  });

  test('every xmlid target is a record of the DZ bundle', () => {
    const defaults = dzChartTemplateDefaults();
    const accountXmlids = new Set(DZ_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(DZ_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      DZ_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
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
    const without413 = DZ_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_dz_413');
    const error = thrown(() => dzChartTemplateDefaults(without413));
    expect(error).toBeInstanceOf(DzError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.receivableAccountId');
    expect(error.message).toContain('account.account l10n_dz_413');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutPurchase19 = DZ_TAXES.filter((row) => row.xmlid !== 'l10n_dz_vat_purchase_19');
    const error = thrown(() => dzChartTemplateDefaults(DZ_ACCOUNTS, withoutPurchase19));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountPurchaseTaxId');
    expect(error.message).toContain('account.tax l10n_dz_vat_purchase_19');
  });

  test('an account-level target missing from the bundle fails closed', () => {
    const without601 = DZ_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_dz_601');
    const error = thrown(() => dzChartTemplateDefaults(without601));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.l10n_dz_31.accountStockExpenseId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => dzChartTemplateDefaults(DZ_ACCOUNTS, DZ_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.dz');
  });
});

describe('dzAccountCode (code_digits 6)', () => {
  test("zero-fills on the right to six characters, like f'{code:<06}'", () => {
    expect(DZ_CODE_DIGITS).toBe(6);
    expect(dzAccountCode('101')).toBe('101000');
    expect(dzAccountCode('31')).toBe('310000');
    expect(dzAccountCode('4455')).toBe('445500');
    expect(dzAccountCode('')).toBe('000000');
    expect(dzAccountCode('1234567')).toBe('1234567');
  });

  test('an inactive account keeps its code unchanged', () => {
    expect(dzAccountCode('101', false)).toBe('101');
  });
});
