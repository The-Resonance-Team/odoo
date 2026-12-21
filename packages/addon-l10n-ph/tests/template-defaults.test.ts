import { describe, expect, test } from 'bun:test';

import {
  PH_ACCOUNTS,
  PH_TAXES,
  PH_TAX_GROUPS,
  PhLocalizationError,
  phChartTemplateDefaults,
  type PhTemplateDefaultValue,
} from '@odoo/addon-l10n-ph';

const literal = (value: string | boolean): PhTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): PhTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): PhTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): PhTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): PhLocalizationError => {
  try {
    run();
  } catch (error) {
    return error as PhLocalizationError;
  }
  throw new Error('expected the mapping to throw');
};

describe('phChartTemplateDefaults (l10n_ph template_ph.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(phChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_ph_res_company, template_ph.py:15-44
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.ph'),
        bankAccountCodePrefix: literal('1020'),
        cashAccountCodePrefix: literal('1010'),
        transferAccountCodePrefix: literal('1002'),
        accountDefaultPosReceivableAccountId: account('l10n_ph_account_103020'),
        incomeCurrencyExchangeAccountId: account('l10n_ph_account_704010'),
        expenseCurrencyExchangeAccountId: account('l10n_ph_account_801010'),
        accountJournalSuspenseAccountId: account('l10n_ph_account_102040'),
        defaultCashDifferenceIncomeAccountId: account('l10n_ph_account_705010'),
        defaultCashDifferenceExpenseAccountId: account('l10n_ph_account_804010'),
        accountSaleTaxId: tax('l10n_ph_tax_sale_12'),
        accountPurchaseTaxId: tax('l10n_ph_tax_purchase_12'),
        incomeAccountId: account('l10n_ph_account_401010'),
        expenseAccountId: account('l10n_ph_account_603090'),
        receivableAccountId: account('l10n_ph_account_103010'),
        payableAccountId: account('l10n_ph_account_201010'),
        transferAccountId: account('l10n_ph_account_102050'),
        accountStockValuationId: account('l10n_ph_account_105010'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_ph_account_705020'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_ph_account_804010'),
        deferredRevenueAccountId: account('l10n_ph_account_203020'),
        deferredExpenseAccountId: account('l10n_ph_account_107030'),
      },
      accounts: {
        // _get_ph_account_account, template_ph.py:51-58
        l10n_ph_account_105010: {
          accountStockExpenseId: account('l10n_ph_account_500000'),
          accountStockVariationId: account('l10n_ph_account_502040'),
        },
      },
      journals: {
        // _get_ph_account_journal, template_ph.py:45-50
        bank: { defaultAccountId: account('l10n_ph_account_102010') },
      },
    });
  });

  test('every xmlid target is a record of the PH bundle', () => {
    const defaults = phChartTemplateDefaults();
    const accountXmlids = new Set(PH_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(PH_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      PH_TAX_GROUPS.flatMap((row) => (row.countryXmlid ? [row.countryXmlid] : [])),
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
    const withoutPayable = PH_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_ph_account_201010');
    const error = thrown(() => phChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(PhLocalizationError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account l10n_ph_account_201010');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = PH_TAXES.filter((row) => row.xmlid !== 'l10n_ph_tax_sale_12');
    const error = thrown(() => phChartTemplateDefaults(PH_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax l10n_ph_tax_sale_12');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => phChartTemplateDefaults(PH_ACCOUNTS, PH_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.ph');
  });
});
