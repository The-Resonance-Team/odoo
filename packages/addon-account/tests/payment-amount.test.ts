import { describe, expect, test } from 'bun:test';

import { computePaymentAmountCompanyCurrencySigned, computePaymentAmountSigned } from '../index';

// Odoo 20 source: odoo-old/addons/account/models/account_payment.py

describe('computePaymentAmountSigned (_compute_amount_signed, :597-602)', () => {
  test('an inbound payment keeps its amount', () => {
    expect(computePaymentAmountSigned({ amount: 100, paymentType: 'inbound' })).toBe(100);
  });

  test('an outbound payment negates its amount', () => {
    expect(computePaymentAmountSigned({ amount: 100, paymentType: 'outbound' })).toBe(-100);
  });

  test('an outbound zero keeps the negated float zero', () => {
    expect(Object.is(computePaymentAmountSigned({ amount: 0, paymentType: 'outbound' }), -0)).toBe(
      true,
    );
  });
});

describe('computePaymentAmountCompanyCurrencySigned (_compute_amount_company_currency_signed, :583-594)', () => {
  const base = {
    hasMove: false,
    liquidityBalances: [] as readonly number[],
    amountSigned: 100,
    currencyId: 2n as bigint | null,
    companyCurrencyId: 1n,
    date: '2026-01-15',
    currencyRates: [{ currency: 2n, company: 1n, day: '2026-01-01', rate: 0.5 }],
    rootCompanyId: 1n,
    companyCurrencyRounding: 0.01,
  };

  test('with a move the liquidity line balances are summed', () => {
    expect(
      computePaymentAmountCompanyCurrencySigned({
        ...base,
        hasMove: true,
        liquidityBalances: [10, -4, 2.5],
      }),
    ).toBe(8.5);
  });

  test('with a move and no liquidity line the sum is zero', () => {
    expect(computePaymentAmountCompanyCurrencySigned({ ...base, hasMove: true })).toBe(0);
  });

  test('without a move a foreign amount is converted at the payment date', () => {
    expect(computePaymentAmountCompanyCurrencySigned(base)).toBe(200);
  });

  test('without a move the amount is rounded to the company currency', () => {
    expect(
      computePaymentAmountCompanyCurrencySigned({ ...base, currencyId: 1n, amountSigned: 1.005 }),
    ).toBe(1.01);
  });

  test('an unset payment currency converts from the company currency', () => {
    expect(computePaymentAmountCompanyCurrencySigned({ ...base, currencyId: null })).toBe(100);
  });

  test('a negative outbound amount converts with its sign', () => {
    expect(
      computePaymentAmountCompanyCurrencySigned({
        ...base,
        amountSigned: -100,
        currencyRates: [{ currency: 2n, company: 1n, day: '2026-01-01', rate: 2 }],
      }),
    ).toBe(-50);
  });
});
