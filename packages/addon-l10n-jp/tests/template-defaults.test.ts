import { describe, expect, test } from 'bun:test';

import {
  JP_ACCOUNTS,
  JP_TAXES,
  JpTemplateError,
  jpChartTemplateDefaults,
  type JpTemplateDefaultValue,
} from '@odoo/addon-l10n-jp';

function flat(value: JpTemplateDefaultValue): unknown {
  if (value.kind === 'ref') return `${value.model}:${value.xmlid}`;
  if (value.kind === 'text') return value.value;
  return value.value;
}

function flatFields(fields: Record<string, JpTemplateDefaultValue>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, flat(value)]));
}

describe('JP chart template defaults', () => {
  const defaults = jpChartTemplateDefaults();

  test('code_digits is 9 (template_jp.py:9-12)', () => {
    expect(defaults.codeDigits).toBe('9');
  });

  test('every company default of _get_jp_res_company', () => {
    expect(flatFields(defaults.company)).toEqual({
      angloSaxonAccounting: false,
      accountFiscalCountryId: 'res.country:base.jp',
      bankAccountCodePrefix: '10A10002',
      cashAccountCodePrefix: '10A10002',
      transferAccountCodePrefix: '10A10002',
      receivableAccountId: 'account.account:l10n_jp_10A100092',
      payableAccountId: 'account.account:l10n_jp_10B100040',
      accountDefaultPosReceivableAccountId: 'account.account:l10n_jp_10A100091',
      incomeCurrencyExchangeAccountId: 'account.account:l10n_jp_10D200100',
      expenseCurrencyExchangeAccountId: 'account.account:l10n_jp_10E300340',
      accountJournalSuspenseAccountId: 'account.account:l10n_jp_10A100022',
      accountJournalEarlyPayDiscountLossAccountId: 'account.account:l10n_jp_10E300040',
      accountJournalEarlyPayDiscountGainAccountId: 'account.account:l10n_jp_10D200050',
      incomeAccountId: 'account.account:l10n_jp_10D100030',
      expenseAccountId: 'account.account:l10n_jp_10E200200',
      accountSaleTaxId: 'account.tax:l10n_jp_tax_sale_10',
      accountPurchaseTaxId: 'account.tax:l10n_jp_tax_purchase_10',
      transferAccountId: 'account.account:l10n_jp_10A100850',
      accountStockValuationId: 'account.account:l10n_jp_10A100280',
      defaultCashDifferenceExpenseAccountId: 'account.account:l10n_jp_10E300890',
      defaultCashDifferenceIncomeAccountId: 'account.account:l10n_jp_10D200720',
      deferredExpenseAccountId: 'account.account:l10n_jp_10A100540',
      deferredRevenueAccountId: 'account.account:l10n_jp_10B100170',
      accountProductionWipAccountId: 'account.account:l10n_jp_10A100400',
      accountProductionWipOverheadAccountId: 'account.account:l10n_jp_10E110660',
    });
  });

  test('journals: bank default account and the cash journal (template_jp.py:38-51)', () => {
    expect(Object.keys(defaults.journals)).toEqual(['bank', 'cash']);
    expect(flatFields(defaults.journals['bank'] ?? {})).toEqual({
      defaultAccountId: 'account.account:l10n_jp_10A100024',
    });
    expect(flatFields(defaults.journals['cash'] ?? {})).toEqual({
      name: { en_US: 'Cash' },
      type: 'cash',
      defaultAccountId: 'account.account:l10n_jp_10A100021',
    });
  });

  test('20 account rows, each with depreciation and expense accounts', () => {
    expect(Object.keys(defaults.accounts)).toHaveLength(20);
    expect(flatFields(defaults.accounts['l10n_jp_10A210620'] ?? {})).toEqual({
      assetDepreciationAccountId: 'account.account:l10n_jp_10A210920',
      assetExpenseAccountId: 'account.account:l10n_jp_10E200220',
    });
    expect(flatFields(defaults.accounts['l10n_jp_10A220130'] ?? {})).toEqual({
      assetDepreciationAccountId: 'account.account:l10n_jp_10A220130',
      assetExpenseAccountId: 'account.account:l10n_jp_10E200560',
    });
    const depreciationRows = Object.values(defaults.accounts).filter((fields) =>
      Object.keys(fields).includes('assetDepreciationAccountId'),
    );
    expect(depreciationRows).toHaveLength(18);
    for (const fields of depreciationRows) {
      expect(Object.keys(fields)).toEqual(['assetDepreciationAccountId', 'assetExpenseAccountId']);
    }
    expect(flatFields(defaults.accounts['l10n_jp_10A100280'] ?? {})).toEqual({
      accountStockVariationId: 'account.account:l10n_jp_10E100030',
    });
    expect(flatFields(defaults.accounts['l10n_jp_10A100310'] ?? {})).toEqual({
      accountStockVariationId: 'account.account:l10n_jp_10E100030',
    });
  });

  test('every reference resolves in the shipped bundle', () => {
    const accounts = new Set(JP_ACCOUNTS.map((a) => a.xmlid));
    const taxes = new Set(JP_TAXES.map((t) => t.xmlid));
    const all = [
      defaults.company,
      ...Object.values(defaults.accounts),
      ...Object.values(defaults.journals),
    ];
    for (const fields of all) {
      for (const value of Object.values(fields)) {
        if (value.kind !== 'ref') continue;
        const known =
          value.model === 'account.account'
            ? accounts
            : value.model === 'account.tax'
              ? taxes
              : null;
        if (value.model === 'res.country') {
          expect(value.xmlid).toBe('base.jp');
        } else {
          expect(known?.has(value.xmlid)).toBe(true);
        }
      }
    }
  });
});

describe('JP chart template fail-closed checks', () => {
  test('a missing account throws a typed error', () => {
    const without = JP_ACCOUNTS.filter((a) => a.xmlid !== 'l10n_jp_10A100092');
    expect(() => jpChartTemplateDefaults(without)).toThrow(JpTemplateError);
    try {
      jpChartTemplateDefaults(without);
    } catch (error) {
      expect((error as JpTemplateError).code).toBe('unknown_template_default_target');
      expect((error as Error).message).toContain(
        'company.receivableAccountId -> account.account l10n_jp_10A100092',
      );
    }
  });

  test('a missing tax throws a typed error', () => {
    const without = JP_TAXES.filter((t) => t.xmlid !== 'l10n_jp_tax_purchase_10');
    expect(() => jpChartTemplateDefaults(JP_ACCOUNTS, without)).toThrow(JpTemplateError);
  });

  test('a missing country throws a typed error', () => {
    expect(() => jpChartTemplateDefaults(JP_ACCOUNTS, JP_TAXES, [])).toThrow(JpTemplateError);
  });
});
