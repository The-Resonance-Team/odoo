// Odoo 20 source: odoo-old/addons/point_of_sale/models/pos_config.py
// (_compute_fast_payment_method_ids :375-381, _compute_cash_control :383-386,
// _compute_currency :404-411, _compute_current_session :413-424,
// _check_payment_methods :565-571, _compute_current_session_user :582-598,
// _check_rounding_method_strategy :599-612, _check_currencies :620-634,
// _get_available_pricelists :1448-1451, _is_quantities_set :1467-1469,
// _get_rounding_method_for_invoice :1489-1502).
import { describe, expect, test } from 'bun:test';

import {
  checkConfigCurrencies,
  checkRoundingMethodStrategy,
  checkSingleCashPaymentMethod,
  computeCashControl,
  computeCurrencyId,
  computeCurrentSession,
  computeCurrentSessionUser,
  computeFastPaymentMethodIds,
  computeRoundingMethodForInvoice,
  getAvailablePricelistIds,
  isQuantitiesSet,
} from '../index';

describe('config computes (pos_config.py:375-424,582-598)', () => {
  test('the currency comes from the journal, its company, or the config company', () => {
    expect(
      computeCurrencyId({
        journalCurrencyId: 5,
        journalCompanyCurrencyId: 6,
        companyCurrencyId: 7,
      }),
    ).toBe(5);
    expect(computeCurrencyId({ journalCompanyCurrencyId: 6, companyCurrencyId: 7 })).toBe(6);
    expect(computeCurrencyId({ companyCurrencyId: 7 })).toBe(7);
  });

  test('cash control follows the cash payment methods', () => {
    expect(computeCashControl(['bank'])).toBe(false);
    expect(computeCashControl(['bank', 'cash'])).toBe(true);
  });

  test('fast payment methods are filtered; none disables the feature', () => {
    expect(
      computeFastPaymentMethodIds({
        fastPaymentMethodIds: [1, 2, 3],
        paymentMethodIds: [1, 3],
        useFastPayment: true,
      }),
    ).toEqual({ ids: [1, 3], useFastPayment: true });
    expect(
      computeFastPaymentMethodIds({
        fastPaymentMethodIds: [1],
        paymentMethodIds: [1],
        useFastPayment: false,
      }),
    ).toEqual({ ids: [1], useFastPayment: false });
    expect(
      computeFastPaymentMethodIds({
        fastPaymentMethodIds: [2],
        paymentMethodIds: [1],
        useFastPayment: true,
      }),
    ).toEqual({ ids: [], useFastPayment: false });
  });

  test('the current session is the first non-closed one', () => {
    expect(
      computeCurrentSession([
        { id: 3, state: 'closed' },
        { id: 2, state: 'opening_control' },
        { id: 1, state: 'opened' },
      ]),
    ).toEqual({
      hasActiveSession: true,
      currentSessionId: 2,
      currentSessionState: 'opening_control',
    });
    expect(computeCurrentSession([{ id: 2, state: 'opening_control' }])).toEqual({
      hasActiveSession: false,
      currentSessionId: 2,
      currentSessionState: 'opening_control',
    });
    expect(computeCurrentSession([{ id: 3, state: 'closed' }])).toEqual({
      hasActiveSession: false,
      currentSessionId: null,
      currentSessionState: null,
    });
  });

  test('the current session user and how many whole days it is open', () => {
    const now = new Date('2026-01-03T12:00:00Z');
    expect(
      computeCurrentSessionUser(
        [{ state: 'opened', userId: 5, userName: 'Ann', startAt: '2026-01-01T00:00:00Z' }],
        now,
      ),
    ).toEqual({ userName: 'Ann', state: 'opened', durationDays: 2, currentUserId: 5 });
    expect(computeCurrentSessionUser([], now)).toEqual({
      userName: null,
      state: null,
      durationDays: 0,
      currentUserId: null,
    });
    expect(
      computeCurrentSessionUser(
        [{ state: 'opened', userId: 5, userName: 'Ann', startAt: null }],
        now,
      ).durationDays,
    ).toBe(0);
  });
});

describe('config checks (pos_config.py:565-634,1448-1502)', () => {
  test('at most one cash payment method', () => {
    expect(checkSingleCashPaymentMethod(['cash'])).toEqual({ ok: true });
    expect(checkSingleCashPaymentMethod(['cash', 'bank'])).toEqual({ ok: true });
    expect(checkSingleCashPaymentMethod(['cash', 'cash'])).toEqual({
      ok: false,
      reason: 'multiple-cash-methods',
    });
  });

  test('cash rounding needs the add-invoice-line strategy', () => {
    expect(
      checkRoundingMethodStrategy({ cashRounding: true, strategy: 'add_invoice_line' }),
    ).toEqual({
      ok: true,
    });
    expect(checkRoundingMethodStrategy({ cashRounding: true, strategy: 'biggest_tax' })).toEqual({
      ok: false,
      reason: 'rounding-strategy',
    });
    expect(checkRoundingMethodStrategy({ cashRounding: false, strategy: 'biggest_tax' })).toEqual({
      ok: true,
    });
  });

  test('the config currency checks in Odoo order', () => {
    const base = {
      usePricelist: true,
      pricelistId: 1,
      availablePricelistIds: [1],
      configCurrencyId: 10,
      paymentMethods: [{ journalCurrencyId: null }],
      availablePricelistCurrencyIds: [10],
    };
    expect(checkConfigCurrencies(base)).toEqual({ ok: true });
    expect(checkConfigCurrencies({ ...base, availablePricelistIds: [2] })).toEqual({
      ok: false,
      reason: 'pricelist-not-available',
    });
    expect(checkConfigCurrencies({ ...base, paymentMethods: [{ journalCurrencyId: 11 }] })).toEqual(
      { ok: false, reason: 'payment-method-currency' },
    );
    expect(checkConfigCurrencies({ ...base, availablePricelistCurrencyIds: [11] })).toEqual({
      ok: false,
      reason: 'pricelist-currency',
    });
  });

  test('available pricelists: all plus the default when used, else the default only', () => {
    expect(
      getAvailablePricelistIds({
        usePricelist: true,
        availablePricelistIds: [1, 2],
        pricelistId: 3,
      }),
    ).toEqual([1, 2, 3]);
    expect(
      getAvailablePricelistIds({
        usePricelist: true,
        availablePricelistIds: [1, 2],
        pricelistId: 2,
      }),
    ).toEqual([1, 2]);
    expect(
      getAvailablePricelistIds({
        usePricelist: false,
        availablePricelistIds: [1, 2],
        pricelistId: 3,
      }),
    ).toEqual([3]);
    expect(
      getAvailablePricelistIds({
        usePricelist: false,
        availablePricelistIds: [1],
        pricelistId: null,
      }),
    ).toEqual([]);
  });

  test('quantities are kept only with a closing entry per product', () => {
    expect(isQuantitiesSet({ useClosingEntryByProduct: true })).toBe(true);
    expect(isQuantitiesSet({ useClosingEntryByProduct: false })).toBe(false);
  });

  test('the rounding method goes on the invoice only for a real payment difference', () => {
    const base = {
      cashRounding: true,
      onlyRoundCashMethod: false,
      hasRoundingMethod: true,
      paymentLines: [{ amountDifference: 0.02, paymentMethodType: 'cash' }],
    };
    expect(computeRoundingMethodForInvoice(base)).toBe(true);
    expect(
      computeRoundingMethodForInvoice({
        ...base,
        paymentLines: [{ amountDifference: 0, paymentMethodType: 'cash' }],
      }),
    ).toBe(false);
    expect(computeRoundingMethodForInvoice({ ...base, cashRounding: false })).toBe(false);
    expect(computeRoundingMethodForInvoice({ ...base, hasRoundingMethod: false })).toBe(false);
    expect(
      computeRoundingMethodForInvoice({
        ...base,
        onlyRoundCashMethod: true,
        paymentLines: [{ amountDifference: 0.02, paymentMethodType: 'bank' }],
      }),
    ).toBe(false);
  });
});
