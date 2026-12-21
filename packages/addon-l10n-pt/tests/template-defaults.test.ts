import { describe, expect, test } from 'bun:test';

import {
  PT_ACCOUNTS,
  PT_TAXES,
  PT_TAX_GROUPS,
  PtDataError,
  ptChartTemplateDefaults,
  type PtTemplateDefaultValue,
} from '@odoo/addon-l10n-pt';

const ref = (
  model: 'account.account' | 'account.tax' | 'res.country',
  xmlid: string,
): PtTemplateDefaultValue => ({ kind: 'ref', model, xmlid });
const literal = (value: string): PtTemplateDefaultValue => ({ kind: 'literal', value });

const errorCode = (run: () => unknown): string | null => {
  try {
    run();
    return null;
  } catch (error) {
    return error instanceof PtDataError ? error.code : 'not-a-pt-data-error';
  }
};

describe('ptChartTemplateDefaults (_get_pt_template_data)', () => {
  test('the template sets no code_digits, so Odoo default 6 applies', () => {
    expect(ptChartTemplateDefaults().codeDigits).toBeNull();
  });
});

describe('ptChartTemplateDefaults (_get_pt_res_company)', () => {
  const expected: readonly (readonly [string, PtTemplateDefaultValue])[] = [
    ['accountFiscalCountryId', ref('res.country', 'base.pt')],
    ['bankAccountCodePrefix', literal('12')],
    ['cashAccountCodePrefix', literal('11')],
    ['transferAccountCodePrefix', literal('1431')],
    ['accountDefaultPosReceivableAccountId', ref('account.account', 'chart_2117')],
    ['incomeCurrencyExchangeAccountId', ref('account.account', 'chart_7861')],
    ['expenseCurrencyExchangeAccountId', ref('account.account', 'chart_6863')],
    ['taxCalculationRoundingMethod', literal('round_globally')],
    ['accountJournalEarlyPayDiscountLossAccountId', ref('account.account', 'chart_682')],
    ['accountJournalEarlyPayDiscountGainAccountId', ref('account.account', 'chart_728')],
    ['accountSaleTaxId', ref('account.tax', 'iva_pt_sale_normal')],
    ['accountPurchaseTaxId', ref('account.tax', 'iva_pt_purchase_normal')],
    ['incomeAccountId', ref('account.account', 'chart_711')],
    ['expenseAccountId', ref('account.account', 'chart_311')],
    ['receivableAccountId', ref('account.account', 'chart_2111')],
    ['payableAccountId', ref('account.account', 'chart_2211')],
    ['accountStockValuationId', ref('account.account', 'chart_331')],
  ];

  test('maps every company default in source order', () => {
    const company = ptChartTemplateDefaults().company;
    expect(Object.keys(company)).toEqual(expected.map(([key]) => key));
    for (const [key, value] of expected) {
      expect(company[key]).toEqual(value);
    }
  });
});

describe('ptChartTemplateDefaults (_get_pt_account_account and _get_account_journal)', () => {
  test('accounts and journals map to their template xmlids', () => {
    const defaults = ptChartTemplateDefaults();
    expect(defaults.accounts).toEqual({
      chart_331: {
        accountStockExpenseId: ref('account.account', 'chart_612'),
        accountStockVariationId: ref('account.account', 'chart_6228'),
      },
    });
    expect(defaults.journals).toEqual({
      cash: { defaultAccountId: ref('account.account', 'chart_11') },
      bank: { defaultAccountId: ref('account.account', 'chart_12') },
    });
  });
});

describe('ptChartTemplateDefaults fail-closed targets', () => {
  test('every target of the shipped bundle resolves', () => {
    expect(errorCode(() => ptChartTemplateDefaults())).toBeNull();
  });

  test('a missing account, tax or country throws a typed error', () => {
    expect(
      errorCode(() =>
        ptChartTemplateDefaults(PT_ACCOUNTS.filter((row) => row.xmlid !== 'chart_711')),
      ),
    ).toBe('unknown_template_default_target');
    expect(
      errorCode(() =>
        ptChartTemplateDefaults(
          PT_ACCOUNTS,
          PT_TAXES.filter((row) => row.xmlid !== 'iva_pt_sale_normal'),
        ),
      ),
    ).toBe('unknown_template_default_target');
    expect(
      errorCode(() =>
        ptChartTemplateDefaults(
          PT_ACCOUNTS,
          PT_TAXES,
          PT_TAX_GROUPS.filter((row) => row.countryXmlid === null),
        ),
      ),
    ).toBe('unknown_template_default_target');
  });

  test('the error names the dangling target', () => {
    try {
      ptChartTemplateDefaults(PT_ACCOUNTS.filter((row) => row.xmlid !== 'chart_612'));
      throw new Error('expected a throw');
    } catch (error) {
      expect(error).toBeInstanceOf(PtDataError);
      expect((error as PtDataError).message).toContain('account.chart_331.accountStockExpenseId');
      expect((error as PtDataError).message).toContain('account.account chart_612');
    }
  });
});
