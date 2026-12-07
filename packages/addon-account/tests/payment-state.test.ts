import { describe, expect, test } from 'bun:test';

import { computePaymentState } from '../index';
import type { PaymentStateInput } from '../index';

// Odoo 20 source: odoo-old/addons/account/models/account_payment.py:496-518
// (_compute_state).

const base: PaymentStateInput = {
  state: 'paid',
  hasMove: true,
  companyCurrencyRounding: 0.01,
  liquidityResiduals: [0],
  reconciledInvoicePaymentStates: [],
  reconciledBillPaymentStates: [],
  outstandingAccountType: null,
};

describe('computePaymentState', () => {
  test('an unset state becomes draft', () => {
    expect(computePaymentState({ ...base, state: null, hasMove: false })).toEqual({
      state: 'draft',
      recomputeIsMatched: false,
    });
  });

  test('a payment with zero liquidity residuals is reconciled', () => {
    expect(computePaymentState({ ...base, liquidityResiduals: [10, -10] })).toEqual({
      state: 'reconciled',
      recomputeIsMatched: false,
    });
  });

  test('residuals that round to zero at the company currency rounding are reconciled', () => {
    expect(computePaymentState({ ...base, liquidityResiduals: [0.004] })).toEqual({
      state: 'reconciled',
      recomputeIsMatched: false,
    });
  });

  test('nonzero liquidity residuals keep the payment paid', () => {
    expect(computePaymentState({ ...base, liquidityResiduals: [0.006] })).toEqual({
      state: 'paid',
      recomputeIsMatched: false,
    });
  });

  test('a reconciled payment with a residual goes back to paid', () => {
    expect(computePaymentState({ ...base, state: 'reconciled', liquidityResiduals: [5] })).toEqual({
      state: 'paid',
      recomputeIsMatched: false,
    });
  });

  test('all reconciled invoices paid make a paid payment reconciled', () => {
    expect(
      computePaymentState({
        ...base,
        hasMove: false,
        reconciledInvoicePaymentStates: ['paid', 'paid'],
      }),
    ).toEqual({ state: 'reconciled', recomputeIsMatched: true });
  });

  test('all reconciled bills paid also make it reconciled', () => {
    expect(
      computePaymentState({
        ...base,
        hasMove: false,
        reconciledBillPaymentStates: ['paid'],
      }),
    ).toEqual({ state: 'reconciled', recomputeIsMatched: true });
  });

  test('a cash outstanding account blocks the invoice-driven transition', () => {
    expect(
      computePaymentState({
        ...base,
        hasMove: false,
        outstandingAccountType: 'asset_cash',
        reconciledInvoicePaymentStates: ['paid'],
      }),
    ).toEqual({ state: 'paid', recomputeIsMatched: false });
  });

  test('one unpaid invoice keeps the payment paid', () => {
    expect(
      computePaymentState({
        ...base,
        hasMove: false,
        reconciledInvoicePaymentStates: ['paid', 'not_paid'],
      }),
    ).toEqual({ state: 'paid', recomputeIsMatched: false });
  });

  test('an empty invoice set is not all paid', () => {
    expect(computePaymentState({ ...base, hasMove: false })).toEqual({
      state: 'paid',
      recomputeIsMatched: false,
    });
  });

  test('a canceled payment is not changed by the invoice check', () => {
    expect(
      computePaymentState({
        ...base,
        state: 'canceled',
        hasMove: false,
        reconciledInvoicePaymentStates: ['paid'],
      }),
    ).toEqual({ state: 'canceled', recomputeIsMatched: false });
  });

  test('a draft payment with a move is not reconciled by residuals', () => {
    expect(computePaymentState({ ...base, state: 'draft', liquidityResiduals: [0] })).toEqual({
      state: 'draft',
      recomputeIsMatched: false,
    });
  });
});
