import { describe, expect, test } from 'bun:test';

import {
  computeCurrencyId,
  computeCurrencyRate,
  computeIsMultipleCurrency,
  getDefaultCurrencyRate,
} from '@odoo/addon-hr-expense';

import type { RateRow } from '@odoo/pkg-currency';

// Odoo 20 source: odoo-old/addons/hr_expense/models/hr_expense.py (pinned
// 67611077d3ee) and odoo-old/odoo/addons/base/models/res_currency.py.
// Odoo cases: addons/hr_expense/tests/test_expenses.py:343-441
// (test_expense_multi_currencies, test_expense_multi_currencies_remove_taxes).

const USD = 1n;
const HRK = 2n;
const ROOT = 10n;
const DAY = '2022-01-25';
// 1 company currency = 2 HRK, like setup_other_currency('HRK') in the tests.
const RATES: readonly RateRow[] = [
  { currency: USD, company: null, day: '2015-12-31', rate: 1 },
  { currency: HRK, company: null, day: '2015-12-31', rate: 2 },
];

describe('computeCurrencyId (_compute_currency_id, :373-377)', () => {
  test('a draft expense of a product with cost uses the company currency', () => {
    expect(
      computeCurrencyId({
        productHasCost: true,
        state: 'draft',
        companyCurrencyId: 1,
        currencyId: 2,
      }),
    ).toBe(1);
  });

  test('otherwise the currency is kept', () => {
    expect(
      computeCurrencyId({
        productHasCost: false,
        state: 'draft',
        companyCurrencyId: 1,
        currencyId: 2,
      }),
    ).toBe(2);
    expect(
      computeCurrencyId({
        productHasCost: true,
        state: 'submitted',
        companyCurrencyId: 1,
        currencyId: 2,
      }),
    ).toBe(2);
  });
});

describe('computeIsMultipleCurrency (_compute_is_multiple_currency, :502-507)', () => {
  test('a different expense currency is multiple', () => {
    expect(
      computeIsMultipleCurrency({
        currencyId: 2,
        companyCurrencyId: 1,
        envCompanyCurrencyId: 3,
      }),
    ).toBe(true);
  });

  test('the company currency falls back to the environment one', () => {
    expect(
      computeIsMultipleCurrency({
        currencyId: 2,
        companyCurrencyId: null,
        envCompanyCurrencyId: 2,
      }),
    ).toBe(false);
    expect(
      computeIsMultipleCurrency({
        currencyId: null,
        companyCurrencyId: 1,
        envCompanyCurrencyId: 1,
      }),
    ).toBe(false);
  });
});

describe('getDefaultCurrencyRate (_get_default_currency_rate, :466-474)', () => {
  // res_currency.py:225-240 and :348-357: inverse of the rate ratio.
  test('a foreign currency converts to the company currency', () => {
    expect(
      getDefaultCurrencyRate({
        fromCurrencyId: HRK,
        toCurrencyId: USD,
        rateRows: RATES,
        rootCompanyId: ROOT,
        day: DAY,
      }),
    ).toBe(0.5);
  });

  test('the company currency converts to the foreign one', () => {
    expect(
      getDefaultCurrencyRate({
        fromCurrencyId: USD,
        toCurrencyId: HRK,
        rateRows: RATES,
        rootCompanyId: ROOT,
        day: DAY,
      }),
    ).toBe(2);
  });

  test('the same currency or a missing one gives 1', () => {
    expect(
      getDefaultCurrencyRate({
        fromCurrencyId: USD,
        toCurrencyId: USD,
        rateRows: [],
        rootCompanyId: ROOT,
        day: DAY,
      }),
    ).toBe(1);
    expect(
      getDefaultCurrencyRate({
        fromCurrencyId: null,
        toCurrencyId: USD,
        rateRows: RATES,
        rootCompanyId: ROOT,
        day: DAY,
      }),
    ).toBe(1);
  });

  test('the latest rate before the day wins', () => {
    const rows: readonly RateRow[] = [
      ...RATES,
      { currency: HRK, company: null, day: '2022-01-01', rate: 4 },
    ];
    expect(
      getDefaultCurrencyRate({
        fromCurrencyId: HRK,
        toCurrencyId: USD,
        rateRows: rows,
        rootCompanyId: ROOT,
        day: DAY,
      }),
    ).toBe(0.25);
  });
});

describe('computeCurrencyRate (_compute_currency_rate, :480-500)', () => {
  test('a foreign currency rate is the company total over the currency total', () => {
    // test_expenses.py:386-391: 500 / 1000 = 0.5, 1520 / 1000 = 1.52.
    expect(
      computeCurrencyRate({
        isMultipleCurrency: true,
        totalAmount: 500,
        totalAmountCurrency: 1000,
        defaultRate: 2,
        currencyName: 'HRK',
        companyCurrencyName: 'USD',
      }),
    ).toEqual({ currencyRate: 0.5, labelCurrencyRate: '1 HRK = 0.500000 USD' });
    expect(
      computeCurrencyRate({
        isMultipleCurrency: true,
        totalAmount: 1520,
        totalAmountCurrency: 1000,
        defaultRate: 2,
        currencyName: 'GBP',
        companyCurrencyName: 'USD',
      }).currencyRate,
    ).toBe(1.52);
  });

  test('without a currency total the default rate is used', () => {
    expect(
      computeCurrencyRate({
        isMultipleCurrency: true,
        totalAmount: 500,
        totalAmountCurrency: 0,
        defaultRate: 0.5,
        currencyName: 'HRK',
        companyCurrencyName: 'USD',
      }),
    ).toEqual({ currencyRate: 0.5, labelCurrencyRate: '1 HRK = 0.500000 USD' });
  });

  test('the company currency has rate 1 and no label', () => {
    expect(
      computeCurrencyRate({
        isMultipleCurrency: false,
        totalAmount: 500,
        totalAmountCurrency: 1000,
        defaultRate: 0.5,
        currencyName: 'USD',
        companyCurrencyName: 'USD',
      }),
    ).toEqual({ currencyRate: 1, labelCurrencyRate: null });
  });

  test('the label falls back to the company currency name and formats 6 digits', () => {
    expect(
      computeCurrencyRate({
        isMultipleCurrency: true,
        totalAmount: 1,
        totalAmountCurrency: 3,
        defaultRate: 1,
        currencyName: null,
        companyCurrencyName: 'USD',
      }).labelCurrencyRate,
    ).toBe('1 USD = 0.333333 USD');
  });
});
