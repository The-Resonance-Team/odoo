import { describe, expect, test } from 'bun:test';

import {
  canBeAdjustedStripeLine,
  decideCaptureAfterPayment,
  findStripeRefundMatch,
  getCapturedCardAndTransactionId,
  shouldCaptureOnZeroTipValidation,
} from '../index';

// Odoo 20 source: addons/pos_stripe/models/pos_payment_method.py
// tests: addons/pos_stripe/tests/test_pos_payment_method.py

describe('_getCapturedCardAndTransactionId (payment_stripe.js:135-160)', () => {
  test('returns false pair when no charges', () => {
    expect(getCapturedCardAndTransactionId({})).toEqual([false, false]);
    expect(getCapturedCardAndTransactionId({ paymentIntent: { charges: { data: [] } } })).toEqual([
      false,
      false,
    ]);
  });

  test('interac_present is treated as already captured', () => {
    expect(
      getCapturedCardAndTransactionId({
        paymentIntent: {
          charges: {
            data: [{ id: 'ch_1', payment_method_details: { type: 'interac_present' } }],
          },
        },
      }),
    ).toEqual(['interac', 'ch_1']);
  });

  test('Australian eftpos is treated as already captured with brand', () => {
    expect(
      getCapturedCardAndTransactionId({
        paymentIntent: {
          charges: {
            data: [
              {
                id: 'ch_2',
                payment_method_details: {
                  type: 'card_present',
                  card_present: { brand: 'eftpos_australia', network: 'eftpos_au' },
                },
              },
            ],
          },
        },
      }),
    ).toEqual(['eftpos_australia', 'ch_2']);
  });

  test('normal card present is not pre-captured', () => {
    expect(
      getCapturedCardAndTransactionId({
        paymentIntent: {
          charges: {
            data: [
              {
                id: 'ch_3',
                payment_method_details: {
                  type: 'card_present',
                  card_present: { brand: 'visa', network: 'visa' },
                },
              },
            ],
          },
        },
      }),
    ).toEqual([false, false]);
  });
});

describe('canBeAdjusted / capture decision (payment_stripe.js:270-318)', () => {
  const adjustableLine = {
    paymentProvider: 'stripe',
    cardType: 'visa',
    stripeCardPresentNetwork: 'visa',
    stripeOvercaptureSupported: true,
  };

  test('stripe line is adjustable when tip-after-payment enabled and supported', () => {
    expect(canBeAdjustedStripeLine(adjustableLine, { setTipAfterPayment: true })).toBe(true);
    expect(
      decideCaptureAfterPayment({ line: adjustableLine, config: { setTipAfterPayment: true } }),
    ).toEqual({
      action: 'defer',
      reason: 'tip-adjustable',
    });
  });

  test('captures immediately when tip-after-payment disabled', () => {
    expect(canBeAdjustedStripeLine(adjustableLine, { setTipAfterPayment: false })).toBe(false);
    expect(
      decideCaptureAfterPayment({ line: adjustableLine, config: { setTipAfterPayment: false } }),
    ).toEqual({
      action: 'capture',
      warnOvercaptureUnsupported: false,
    });
  });

  test('captures immediately and warns when overcapture unsupported', () => {
    const line = { ...adjustableLine, stripeOvercaptureSupported: false as const };
    expect(canBeAdjustedStripeLine(line, { setTipAfterPayment: true })).toBe(false);
    expect(decideCaptureAfterPayment({ line, config: { setTipAfterPayment: true } })).toEqual({
      action: 'capture',
      warnOvercaptureUnsupported: true,
    });
  });

  test('interac and eftpos_au are never adjustable', () => {
    expect(
      canBeAdjustedStripeLine(
        { ...adjustableLine, cardType: 'interac' },
        { setTipAfterPayment: true },
      ),
    ).toBe(false);
    expect(
      canBeAdjustedStripeLine(
        { ...adjustableLine, stripeCardPresentNetwork: 'eftpos_au' },
        { setTipAfterPayment: true },
      ),
    ).toBe(false);
  });

  test('non-stripe provider is not adjustable', () => {
    expect(
      canBeAdjustedStripeLine(
        { ...adjustableLine, paymentProvider: 'adyen' },
        { setTipAfterPayment: true },
      ),
    ).toBe(false);
  });
});

describe('refund matching (payment_screen.js override)', () => {
  test('finds matching stripe payment line with sufficient amount', () => {
    expect(
      findStripeRefundMatch({
        isRefundOrder: true,
        amountDueAbs: 10,
        refundedOrderPaymentLines: [
          { amount: 5, paymentMethodPaymentProvider: 'stripe' },
          { amount: 10, paymentMethodPaymentProvider: 'stripe' },
        ],
      }),
    ).toBe(1);
  });

  test('ignores non-stripe lines and insufficient amounts', () => {
    expect(
      findStripeRefundMatch({
        isRefundOrder: true,
        amountDueAbs: 10,
        refundedOrderPaymentLines: [
          { amount: 20, paymentMethodPaymentProvider: 'adyen' },
          { amount: 5, paymentMethodPaymentProvider: 'stripe' },
        ],
      }),
    ).toBe(-1);
  });

  test('returns -1 when not a refund order', () => {
    expect(
      findStripeRefundMatch({
        isRefundOrder: false,
        amountDueAbs: 10,
        refundedOrderPaymentLines: [{ amount: 10, paymentMethodPaymentProvider: 'stripe' }],
      }),
    ).toBe(-1);
  });
});

describe('zero-tip capture decision (tip_screen.js override)', () => {
  test('captures on zero tip for stripe when order is synced or not restaurant', () => {
    expect(
      shouldCaptureOnZeroTipValidation({
        inputTipAmountIsZero: true,
        orderIsSynced: true,
        isRestaurantModule: true,
        paymentProvider: 'stripe',
      }),
    ).toBe(true);
    expect(
      shouldCaptureOnZeroTipValidation({
        inputTipAmountIsZero: true,
        orderIsSynced: false,
        isRestaurantModule: false,
        paymentProvider: 'stripe',
      }),
    ).toBe(true);
  });

  test('does not capture when tip is non-zero, provider differs, or restaurant unsynced', () => {
    expect(
      shouldCaptureOnZeroTipValidation({
        inputTipAmountIsZero: false,
        orderIsSynced: true,
        isRestaurantModule: false,
        paymentProvider: 'stripe',
      }),
    ).toBe(false);
    expect(
      shouldCaptureOnZeroTipValidation({
        inputTipAmountIsZero: true,
        orderIsSynced: false,
        isRestaurantModule: true,
        paymentProvider: 'stripe',
      }),
    ).toBe(false);
    expect(
      shouldCaptureOnZeroTipValidation({
        inputTipAmountIsZero: true,
        orderIsSynced: true,
        isRestaurantModule: false,
        paymentProvider: 'adyen',
      }),
    ).toBe(false);
  });
});
