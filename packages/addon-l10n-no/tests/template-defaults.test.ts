import { describe, expect, test } from 'bun:test';

import {
  NORWAY_ACCOUNTS,
  NORWAY_TAXES,
  NORWAY_TAX_GROUPS,
  NorwayTemplateError,
  norwayChartTemplateDefaults,
  type NorwayTemplateDefaultValue,
} from '@odoo/addon-l10n-no';

const literal = (value: string | boolean): NorwayTemplateDefaultValue => ({
  kind: 'literal',
  value,
});
const account = (xmlid: string): NorwayTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): NorwayTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): NorwayTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): NorwayTemplateError => {
  try {
    run();
  } catch (error) {
    return error as NorwayTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('norwayChartTemplateDefaults (l10n_no template_no.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(norwayChartTemplateDefaults()).toEqual({
      codeDigits: '4',
      company: {
        // _get_no_res_company, template_no.py:17-34
        accountFiscalCountryId: country('base.no'),
        bankAccountCodePrefix: literal('1920'),
        cashAccountCodePrefix: literal('1900'),
        transferAccountCodePrefix: literal('1940'),
        accountDefaultPosReceivableAccountId: account('chart1500'),
        incomeCurrencyExchangeAccountId: account('chart8060'),
        expenseCurrencyExchangeAccountId: account('chart8160'),
        accountJournalEarlyPayDiscountLossAccountId: account('chart4372'),
        accountJournalEarlyPayDiscountGainAccountId: account('chart3082'),
        accountSaleTaxId: tax('tax3'),
        accountPurchaseTaxId: tax('tax2'),
        expenseAccountId: account('chart4000'),
        incomeAccountId: account('chart3000'),
        receivableAccountId: account('chart1500'),
        payableAccountId: account('chart2400'),
      },
    });
  });

  test('code_digits is the 4 digits of the Norwegian chart', () => {
    expect(norwayChartTemplateDefaults().codeDigits).toBe('4');
  });

  test('fails closed when the bundle lacks a referenced account', () => {
    const error = thrown(() => norwayChartTemplateDefaults([], NORWAY_TAXES, NORWAY_TAX_GROUPS));
    expect(error).toBeInstanceOf(NorwayTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('chart1500');
  });

  test('fails closed when the bundle lacks the country evidence', () => {
    const error = thrown(() => norwayChartTemplateDefaults(NORWAY_ACCOUNTS, NORWAY_TAXES, []));
    expect(error.message).toContain('base.no');
  });
});
