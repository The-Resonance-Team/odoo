import { describe, expect, test } from 'bun:test';

import {
  HN_ACCOUNTS,
  HN_TAXES,
  HnTemplateError,
  hnChartTemplateDefaults,
  type HnTemplateDefaultValue,
} from '@odoo/addon-l10n-hn';

const literal = (value: string | boolean): HnTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): HnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): HnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): HnTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): HnTemplateError => {
  try {
    run();
  } catch (error) {
    return error as HnTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('hnChartTemplateDefaults (l10n_hn template_hn.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(hnChartTemplateDefaults()).toEqual({
      codeDigits: '9',
      company: {
        // _get_hn_res_company, template_hn.py:19-36
        accountFiscalCountryId: country('base.hn'),
        bankAccountCodePrefix: literal('1.1.01.'),
        cashAccountCodePrefix: literal('1.1.01.'),
        transferAccountCodePrefix: literal('1.1.01.00'),
        accountDefaultPosReceivableAccountId: account('cta110205'),
        incomeCurrencyExchangeAccountId: account('cta410103'),
        expenseCurrencyExchangeAccountId: account('cta710101'),
        accountJournalEarlyPayDiscountLossAccountId: account('cta620202'),
        accountJournalEarlyPayDiscountGainAccountId: account('cta420102'),
        accountSaleTaxId: tax('impuestos_plantilla_isv_por_pagar'),
        accountPurchaseTaxId: tax('impuestos_plantilla_isv_por_cobrar'),
        incomeAccountId: account('cta410101'),
        expenseAccountId: account('cta510101'),
        receivableAccountId: account('cta110201'),
        payableAccountId: account('cta210101'),
        accountStockValuationId: account('cta130601'),
      },
      accounts: {
        // _get_hn_account_account, template_hn.py:41-46
        cta130601: {
          accountStockExpenseId: account('cta510101'),
          accountStockVariationId: account('cta620201'),
        },
      },
    });
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutCta110205 = HN_ACCOUNTS.filter((row) => row.xmlid !== 'cta110205');
    const error = thrown(() => hnChartTemplateDefaults(withoutCta110205));
    expect(error).toBeInstanceOf(HnTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountDefaultPosReceivableAccountId');
    expect(error.message).toContain('account.account cta110205');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSaleTax = HN_TAXES.filter(
      (row) => row.xmlid !== 'impuestos_plantilla_isv_por_pagar',
    );
    const error = thrown(() => hnChartTemplateDefaults(HN_ACCOUNTS, withoutSaleTax));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax impuestos_plantilla_isv_por_pagar');
  });

  test('an account override target missing from the bundle fails closed', () => {
    const withoutCta620201 = HN_ACCOUNTS.filter((row) => row.xmlid !== 'cta620201');
    const error = thrown(() => hnChartTemplateDefaults(withoutCta620201));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.cta130601.accountStockVariationId');
    expect(error.message).toContain('account.account cta620201');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => hnChartTemplateDefaults(HN_ACCOUNTS, HN_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.hn');
  });
});
