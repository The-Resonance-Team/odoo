import { describe, expect, test } from 'bun:test';

import {
  LvDataError,
  LV_ACCOUNTS,
  LV_TAXES,
  LV_TAX_GROUPS,
  lvAccountCode,
  lvChartTemplateDefaults,
  type LvTemplateDefaultValue,
} from '@odoo/addon-l10n-lv';

const literal = (value: string | boolean): LvTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): LvTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): LvTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): LvTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): LvDataError => {
  try {
    run();
  } catch (error) {
    return error as LvDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('lvChartTemplateDefaults (l10n_lv template_lv.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(lvChartTemplateDefaults()).toEqual({
      codeDigits: '4',
      company: {
        // _get_lv_res_company, template_lv.py:15-39
        angloSaxonAccounting: literal(true),
        accountFiscalCountryId: country('base.lv'),
        bankAccountCodePrefix: literal('2620'),
        cashAccountCodePrefix: literal('2610'),
        transferAccountCodePrefix: literal('2700'),
        accountDefaultPosReceivableAccountId: account('a2613'),
        incomeCurrencyExchangeAccountId: account('a8150'),
        expenseCurrencyExchangeAccountId: account('a8250'),
        accountJournalSuspenseAccountId: account('a26291'),
        accountJournalEarlyPayDiscountLossAccountId: account('a8299'),
        accountJournalEarlyPayDiscountGainAccountId: account('a8199'),
        defaultCashDifferenceIncomeAccountId: account('a8199'),
        defaultCashDifferenceExpenseAccountId: account('a8299'),
        accountSaleTaxId: tax('VAT_S_G_21_LV'),
        accountPurchaseTaxId: tax('VAT_P_G_21_LV'),
        expenseAccountId: account('a7550'),
        incomeAccountId: account('a6110'),
        receivableAccountId: account('a2310'),
        payableAccountId: account('a5310'),
      },
    });
    expect(Object.keys(lvChartTemplateDefaults().company)).toHaveLength(19);
  });

  test('every xmlid target is a record of the LV bundle', () => {
    const defaults = lvChartTemplateDefaults();
    const accountXmlids = new Set(LV_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(LV_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      LV_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = LV_ACCOUNTS.filter((row) => row.xmlid !== 'a5310');
    const error = thrown(() => lvChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(LvDataError);
    expect(error.code).toBe('unknown_template_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account a5310');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = LV_TAXES.filter((row) => row.xmlid !== 'VAT_S_G_21_LV');
    const error = thrown(() => lvChartTemplateDefaults(LV_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax VAT_S_G_21_LV');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => lvChartTemplateDefaults(LV_ACCOUNTS, LV_TAXES, []));
    expect(error.code).toBe('unknown_template_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.lv');
  });
});

describe('lvAccountCode (code_digits 4)', () => {
  test('zero-fills on the right to four characters', () => {
    // Odoo: f'{code:<0{code_digits}}' (chart_template.py:462, :548-553).
    expect(lvAccountCode('57')).toBe('5700');
    expect(lvAccountCode('1')).toBe('1000');
    expect(lvAccountCode('1110')).toBe('1110');
    expect(lvAccountCode('26291')).toBe('26291');
  });

  test('an inactive account keeps its raw code', () => {
    expect(lvAccountCode('57', false)).toBe('57');
  });
});
