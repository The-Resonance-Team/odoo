import { describe, expect, test } from 'bun:test';

import {
  LB_ACCOUNTS,
  LB_TAX_GROUPS,
  LbLocalizationError,
  lbChartTemplateDefaults,
  normalizeLbAccountCode,
  type LbTemplateDefaultValue,
} from '@odoo/addon-l10n-lb-account';

const literal = (value: string | boolean): LbTemplateDefaultValue => ({ kind: 'literal', value });
const account = (xmlid: string): LbTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const country = (xmlid: string): LbTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): LbLocalizationError => {
  try {
    run();
  } catch (error) {
    return error as LbLocalizationError;
  }
  throw new Error('expected the mapping to throw');
};

describe('lbChartTemplateDefaults (l10n_lb_account template_lb.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(lbChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_leb_res_company, template_lb.py:19-40
        accountFiscalCountryId: country('base.lb'),
        bankAccountCodePrefix: literal('5121'),
        cashAccountCodePrefix: literal('5300'),
        transferAccountCodePrefix: literal('5400'),
        accountDefaultPosReceivableAccountId: account('lb_account_413003'),
        incomeCurrencyExchangeAccountId: account('lb_account_775100'),
        expenseCurrencyExchangeAccountId: account('lb_account_675100'),
        accountJournalSuspenseAccountId: account('lb_account_540002'),
        accountJournalEarlyPayDiscountLossAccountId: account('lb_account_709001'),
        accountJournalEarlyPayDiscountGainAccountId: account('lb_account_778001'),
        defaultCashDifferenceIncomeAccountId: account('lb_account_701000'),
        defaultCashDifferenceExpenseAccountId: account('lb_account_601101'),
        deferredExpenseAccountId: account('lb_account_472001'),
        deferredRevenueAccountId: account('lb_account_473001'),
        expenseAccountId: account('lb_account_601101'),
        incomeAccountId: account('lb_account_701000'),
        receivableAccountId: account('lb_account_413004'),
        payableAccountId: account('lb_account_403501'),
        accountStockValuationId: account('lb_account_370001'),
        stockAccountProductionCostId: account('lb_account_370004'),
      },
    });
  });

  test('every xmlid target is a record of the LB bundle', () => {
    const defaults = lbChartTemplateDefaults();
    const accountXmlids = new Set(LB_ACCOUNTS.map((row) => row.xmlid));
    const countryXmlids = new Set(
      LB_TAX_GROUPS.map((row) => `base.${row.countryCode.toLowerCase()}`),
    );
    for (const value of Object.values(defaults.company)) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutPayable = LB_ACCOUNTS.filter((row) => row.xmlid !== 'lb_account_403501');
    const error = thrown(() => lbChartTemplateDefaults(withoutPayable));
    expect(error).toBeInstanceOf(LbLocalizationError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account lb_account_403501');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => lbChartTemplateDefaults(LB_ACCOUNTS, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.lb');
  });
});

describe('normalizeLbAccountCode (chart_template.py:462, :548-553)', () => {
  test('pads an active code on the right to six digits', () => {
    expect(normalizeLbAccountCode('1011', true)).toBe('101100');
    expect(normalizeLbAccountCode('101101', true)).toBe('101101');
  });

  test('keeps an inactive code unchanged', () => {
    expect(normalizeLbAccountCode('1011', false)).toBe('1011');
  });
});
