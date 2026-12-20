import { describe, expect, test } from 'bun:test';

import {
  KW_ACCOUNTS,
  KwTemplateError,
  kwChartTemplateDefaults,
  type KwTemplateDefaultValue,
} from '@odoo/addon-l10n-kw';

const literal = (value: string): KwTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): KwTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const country = (xmlid: string): KwTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): KwTemplateError => {
  try {
    run();
  } catch (error) {
    return error as KwTemplateError;
  }
  throw new Error('expected the mapping to throw');
};

describe('kwChartTemplateDefaults (l10n_kw template_kw.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(kwChartTemplateDefaults()).toEqual({
      code: 'kw',
      codeDigits: '6',
      company: {
        // _get_kw_res_company, template_kw.py:18-37
        accountFiscalCountryId: country('base.kw'),
        bankAccountCodePrefix: literal('1000'),
        cashAccountCodePrefix: literal('1009'),
        transferAccountCodePrefix: literal('1001'),
        accountDefaultPosReceivableAccountId: account('kw_account_100202'),
        incomeCurrencyExchangeAccountId: account('kw_account_400301'),
        expenseCurrencyExchangeAccountId: account('kw_account_500903'),
        accountJournalSuspenseAccountId: account('kw_account_100102'),
        accountJournalEarlyPayDiscountLossAccountId: account('kw_account_501107'),
        accountJournalEarlyPayDiscountGainAccountId: account('kw_account_400304'),
        defaultCashDifferenceIncomeAccountId: account('kw_account_400302'),
        defaultCashDifferenceExpenseAccountId: account('kw_account_500909'),
        deferredExpenseAccountId: account('kw_account_100416'),
        deferredRevenueAccountId: account('kw_account_200401'),
        expenseAccountId: account('kw_account_500101'),
        incomeAccountId: account('kw_account_400101'),
        receivableAccountId: account('kw_account_100201'),
        payableAccountId: account('kw_account_200101'),
        accountStockValuationId: account('kw_account_100502'),
        stockAccountProductionCostId: account('kw_account_100505'),
      },
    });
  });

  test('has the source field counts', () => {
    const fields = Object.values(kwChartTemplateDefaults().company);
    expect(fields).toHaveLength(20);
    expect(fields.filter((value) => value.kind === 'literal')).toHaveLength(3);
    expect(fields.filter((value) => value.kind === 'ref')).toHaveLength(17);
  });

  test('every account target is a record of the KW bundle', () => {
    const accountXmlids = new Set(KW_ACCOUNTS.map((row) => row.xmlid));
    for (const value of Object.values(kwChartTemplateDefaults().company)) {
      if (value.kind === 'ref' && value.model === 'account.account') {
        expect(accountXmlids.has(value.xmlid)).toBe(true);
      }
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = KW_ACCOUNTS.filter((row) => row.xmlid !== 'kw_account_200101');
    const error = thrown(() => kwChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(KwTemplateError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account kw_account_200101');
  });

  test('a second missing account target also fails closed', () => {
    const withoutPos = KW_ACCOUNTS.filter((row) => row.xmlid !== 'kw_account_100202');
    const error = thrown(() => kwChartTemplateDefaults(withoutPos));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountDefaultPosReceivableAccountId');
  });
});
