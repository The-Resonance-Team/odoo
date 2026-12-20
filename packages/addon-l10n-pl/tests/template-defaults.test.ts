import { describe, expect, test } from 'bun:test';

import {
  PL_ACCOUNTS,
  PL_TAX_GROUPS,
  PlTemplateError,
  plChartTemplateDefaults,
  type PlTemplateDefaultValue,
} from '@odoo/addon-l10n-pl';

const literal = (value: string | boolean): PlTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): PlTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const country = (xmlid: string): PlTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): PlTemplateError => {
  try {
    run();
  } catch (error) {
    return error as PlTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('plChartTemplateDefaults (l10n_pl template_pl.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(plChartTemplateDefaults()).toEqual({
      codeDigits: '8',
      company: {
        // _get_pl_res_company, template_pl.py:16-37
        accountFiscalCountryId: country('base.pl'),
        bankAccountCodePrefix: literal('11.000.00'),
        cashAccountCodePrefix: literal('12.000.00'),
        transferAccountCodePrefix: literal('11.090.00'),
        accountDefaultPosReceivableAccountId: account('chart20000200'),
        incomeCurrencyExchangeAccountId: account('chart75000600'),
        expenseCurrencyExchangeAccountId: account('chart75010400'),
        accountJournalEarlyPayDiscountLossAccountId: account('chart75010900'),
        accountJournalEarlyPayDiscountGainAccountId: account('chart75000900'),
        defaultCashDifferenceIncomeAccountId: account('chart75000700'),
        defaultCashDifferenceExpenseAccountId: account('chart75010500'),
        expenseAccountId: account('chart70010100'),
        incomeAccountId: account('chart73000100'),
        receivableAccountId: account('chart20000100'),
        payableAccountId: account('chart21000100'),
        accountStockValuationId: account('chart33000400'),
      },
      accounts: {
        // _get_pl_account_account, template_pl.py:39-44
        chart33000400: {
          accountStockExpenseId: account('chart73010100'),
          accountStockVariationId: account('chart74010100'),
        },
      },
    });
  });

  test('every company default targets a bundled account', () => {
    const known = new Set(PL_ACCOUNTS.map((row) => row.xmlid));
    for (const value of Object.values(plChartTemplateDefaults().company)) {
      if (value.kind === 'ref' && value.model === 'account.account') {
        expect(known.has(value.xmlid)).toBe(true);
      }
    }
  });

  test('a missing account target fails closed', () => {
    const withoutReceivable = PL_ACCOUNTS.filter((row) => row.xmlid !== 'chart20000100');
    const error = thrown(() => plChartTemplateDefaults(withoutReceivable));
    expect(error).toBeInstanceOf(PlTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.account chart20000100');
  });

  test('a missing country target fails closed', () => {
    const withoutPoland = PL_TAX_GROUPS.map((row) => ({ ...row, countryRef: 'base.de' }));
    const error = thrown(() => plChartTemplateDefaults(PL_ACCOUNTS, withoutPoland));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('res.country base.pl');
  });
});
