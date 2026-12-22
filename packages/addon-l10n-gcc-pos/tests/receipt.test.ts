import { describe, expect, test } from 'bun:test';

import { isSettlement, receiptConditions, type PosPaymentLine } from '@odoo/addon-l10n-gcc-pos';

/**
 * Expected values transcribed from
 * l10n_gcc_pos/receipt/pos_order_receipt.py:9-17 and
 * l10n_gcc_pos/static/src/app/models/pos_order.js:16-24.
 */
const cash: PosPaymentLine = { paymentMethodType: 'cash', amount: -10 };
const payLaterPositive: PosPaymentLine = { paymentMethodType: 'pay_later', amount: 10 };
const payLaterNegative: PosPaymentLine = { paymentMethodType: 'pay_later', amount: -10 };
const payLaterZero: PosPaymentLine = { paymentMethodType: 'pay_later', amount: 0 };

const conditions = (overrides: {
  companyCountryCode?: string | null;
  dualLanguageReceipt?: boolean;
  lineCount?: number;
  payments?: readonly PosPaymentLine[];
}) =>
  receiptConditions({
    companyCountryCode: 'SA',
    dualLanguageReceipt: true,
    lineCount: 1,
    payments: [],
    ...overrides,
  });

describe('receiptConditions', () => {
  test('adds exactly the three GCC conditions', () => {
    expect(conditions({})).toEqual({
      gcc_country: true,
      l10n_gcc_dual_language_receipt: true,
      l10n_gcc_is_settlement: false,
    });
  });

  test('gcc_country follows the company country', () => {
    expect(conditions({ companyCountryCode: 'KW' }).gcc_country).toBe(true);
    expect(conditions({ companyCountryCode: 'JO' }).gcc_country).toBe(false);
    expect(conditions({ companyCountryCode: null }).gcc_country).toBe(false);
  });

  test('the dual-language flag is passed through unchanged', () => {
    expect(conditions({ dualLanguageReceipt: false }).l10n_gcc_dual_language_receipt).toBe(false);
  });

  test('an empty order is a settlement even with no payments (server OR)', () => {
    expect(conditions({ lineCount: 0, payments: [] }).l10n_gcc_is_settlement).toBe(true);
  });

  test('a negative pay_later payment marks a non-empty order as settlement', () => {
    expect(conditions({ lineCount: 2, payments: [payLaterNegative] }).l10n_gcc_is_settlement).toBe(
      true,
    );
  });

  test('positive, zero and non-pay_later payments are not settlements', () => {
    for (const payment of [payLaterPositive, payLaterZero, cash]) {
      expect(conditions({ lineCount: 2, payments: [payment] }).l10n_gcc_is_settlement).toBe(false);
    }
  });

  test('one negative pay_later line among others is enough', () => {
    expect(
      conditions({ lineCount: 3, payments: [payLaterPositive, cash, payLaterNegative] })
        .l10n_gcc_is_settlement,
    ).toBe(true);
  });
});

describe('isSettlement (client JS copy)', () => {
  test('requires an empty order and a negative pay_later payment', () => {
    expect(isSettlement({ isEmpty: true, payments: [payLaterNegative] })).toBe(true);
    expect(isSettlement({ isEmpty: true, payments: [] })).toBe(false);
    expect(isSettlement({ isEmpty: true, payments: [cash] })).toBe(false);
    expect(isSettlement({ isEmpty: false, payments: [payLaterNegative] })).toBe(false);
  });

  test('ignores positive, zero and non-pay_later payments', () => {
    for (const payment of [payLaterPositive, payLaterZero, cash]) {
      expect(isSettlement({ isEmpty: true, payments: [payment] })).toBe(false);
    }
  });

  test('differs from the server condition on an empty order without pay_later', () => {
    // Same order, two Odoo copies: pos_order_receipt.py uses OR, pos_order.js AND.
    expect(conditions({ lineCount: 0, payments: [cash] }).l10n_gcc_is_settlement).toBe(true);
    expect(isSettlement({ isEmpty: true, payments: [cash] })).toBe(false);
  });
});
