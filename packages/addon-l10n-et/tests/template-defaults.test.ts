import { describe, expect, test } from 'bun:test';

import {
  ET_ACCOUNTS,
  ET_TAXES,
  ET_TAX_GROUPS,
  EtDataError,
  etChartTemplateDefaults,
  type EtTemplateDefaultValue,
} from '@odoo/addon-l10n-et';

const literal = (value: string): EtTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): EtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): EtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): EtTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): EtDataError => {
  try {
    run();
  } catch (error) {
    return error as EtDataError;
  }
  throw new Error('expected the mapping to throw');
};

describe('etChartTemplateDefaults (l10n_et template_et.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(etChartTemplateDefaults()).toEqual({
      // _get_et_template_data, template_et.py:9-13
      codeDigits: '6',
      // _get_et_res_company, template_et.py:15-35
      company: {
        accountFiscalCountryId: country('base.et'),
        bankAccountCodePrefix: literal('211'),
        cashAccountCodePrefix: literal('211'),
        transferAccountCodePrefix: literal('212'),
        accountDefaultPosReceivableAccountId: account('l10n_et2215'),
        incomeCurrencyExchangeAccountId: account('l10n_et6435'),
        expenseCurrencyExchangeAccountId: account('l10n_et6436'),
        accountJournalEarlyPayDiscountLossAccountId: account('l10n_et626001'),
        accountJournalEarlyPayDiscountGainAccountId: account('l10n_et120001'),
        accountSaleTaxId: tax('id_tax03'),
        accountPurchaseTaxId: tax('id_tax08'),
        expenseAccountId: account('l10n_et2301'),
        incomeAccountId: account('l10n_et1100'),
        receivableAccountId: account('l10n_et2211'),
        payableAccountId: account('l10n_et3002'),
      },
    });
  });

  test('every xmlid target is a record of the ET bundle', () => {
    const defaults = etChartTemplateDefaults();
    const accountXmlids = new Set(ET_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(ET_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      ET_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = ET_ACCOUNTS.filter((row) => row.xmlid !== 'l10n_et3002');
    const error = thrown(() => etChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(EtDataError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account l10n_et3002');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = ET_TAXES.filter((row) => row.xmlid !== 'id_tax03');
    const error = thrown(() => etChartTemplateDefaults(ET_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax id_tax03');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => etChartTemplateDefaults(ET_ACCOUNTS, ET_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.et');
  });
});
