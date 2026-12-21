import { describe, expect, test } from 'bun:test';

import {
  TR_ACCOUNTS,
  TR_TAXES,
  TR_TAX_GROUPS,
  TrError,
  trChartTemplateDefaults,
  type TrTemplateDefaultValue,
} from '../index';

const literal = (value: string | boolean): TrTemplateDefaultValue => ({ kind: 'literal', value });
const text = (value: { en_US?: string; tr_TR?: string }): TrTemplateDefaultValue => ({
  kind: 'text',
  value,
});
const account = (xmlid: string): TrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});
const tax = (xmlid: string): TrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.tax',
  xmlid,
});
const country = (xmlid: string): TrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'res.country',
  xmlid,
});

const thrown = (run: () => unknown): TrError => {
  try {
    run();
  } catch (error) {
    return error as TrError;
  }
  throw new Error('expected the mapping to throw');
};

describe('trChartTemplateDefaults (l10n_tr template_tr.py)', () => {
  test('pins every default of the source with its xmlid target', () => {
    expect(trChartTemplateDefaults()).toEqual({
      codeDigits: '6',
      company: {
        // _get_tr_res_company, template_tr.py:19-36
        accountFiscalCountryId: country('base.tr'),
        bankAccountCodePrefix: literal('102'),
        cashAccountCodePrefix: literal('100'),
        transferAccountCodePrefix: literal('103'),
        accountDefaultPosReceivableAccountId: account('tr123'),
        incomeCurrencyExchangeAccountId: account('tr646'),
        expenseCurrencyExchangeAccountId: account('tr656'),
        accountJournalSuspenseAccountId: account('tr102999'),
        accountSaleTaxId: tax('tr_s_20'),
        accountPurchaseTaxId: tax('tr_p_20'),
        deferredExpenseAccountId: account('tr180'),
        deferredRevenueAccountId: account('tr380'),
        expenseAccountId: account('tr150'),
        incomeAccountId: account('tr600'),
        receivableAccountId: account('tr120'),
        payableAccountId: account('tr320'),
        taxCalculationRoundingMethod: literal('round_per_line'),
        accountStockValuationId: account('tr150'),
      },
      accounts: {
        // _get_tr_account_account, template_tr.py:52-56
        tr150: {
          accountStockExpenseId: account('tr710'),
          accountStockVariationId: account('tr713'),
        },
      },
      journals: {
        // _get_tr_account_journal, template_tr.py:42-47
        cash: {
          name: text({ en_US: 'Cash' }),
          type: literal('cash'),
          showOnDashboard: literal(true),
        },
      },
    });
  });

  test('every xmlid target is a record of the TR bundle', () => {
    const defaults = trChartTemplateDefaults();
    const accountXmlids = new Set(TR_ACCOUNTS.map((row) => row.xmlid));
    const taxXmlids = new Set(TR_TAXES.map((row) => row.xmlid));
    const countryXmlids = new Set(
      TR_TAX_GROUPS.map((row) => `base.${(row.countryCode ?? '').toLowerCase()}`),
    );
    const rows = [
      ...Object.values(defaults.company),
      ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ...Object.values(defaults.journals).flatMap((fields) => Object.values(fields)),
    ];
    for (const value of rows) {
      if (value.kind !== 'ref') continue;
      if (value.model === 'account.account') expect(accountXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'account.tax') expect(taxXmlids.has(value.xmlid)).toBe(true);
      if (value.model === 'res.country') expect(countryXmlids.has(value.xmlid)).toBe(true);
    }
  });

  test('an account target missing from the bundle fails closed', () => {
    const withoutTr320 = TR_ACCOUNTS.filter((row) => row.xmlid !== 'tr320');
    const error = thrown(() => trChartTemplateDefaults(withoutTr320));
    expect(error).toBeInstanceOf(TrError);
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.payableAccountId');
    expect(error.message).toContain('account.account tr320');
  });

  test('a tax target missing from the bundle fails closed', () => {
    const withoutSale20 = TR_TAXES.filter((row) => row.xmlid !== 'tr_s_20');
    const error = thrown(() => trChartTemplateDefaults(TR_ACCOUNTS, withoutSale20));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountSaleTaxId');
    expect(error.message).toContain('account.tax tr_s_20');
  });

  test('an account-side target missing from the bundle fails closed', () => {
    const withoutTr713 = TR_ACCOUNTS.filter((row) => row.xmlid !== 'tr713');
    const error = thrown(() => trChartTemplateDefaults(withoutTr713));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('account.tr150.accountStockVariationId');
  });

  test('a country the bundle does not evidence fails closed', () => {
    const error = thrown(() => trChartTemplateDefaults(TR_ACCOUNTS, TR_TAXES, []));
    expect(error.code).toBe('unknown_template_default_target');
    expect(error.message).toContain('company.accountFiscalCountryId');
    expect(error.message).toContain('res.country base.tr');
  });
});
