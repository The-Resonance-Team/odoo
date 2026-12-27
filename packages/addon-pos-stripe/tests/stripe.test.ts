import { describe, expect, test } from 'bun:test';

import {
  appendPosDataFields,
  appendSelfOrderActions,
  appendTerminalProviderSelection,
  buildStripeCaptureRequest,
  buildStripePaymentIntentParams,
  buildStripeProviderAction,
  buildStripeRefundParams,
  canBeAdjustedStripeLine,
  checkStripeSerialNumber,
  decideCaptureAfterPayment,
  extractStripeAccountMcc,
  findStripeRefundMatch,
  getCapturedCardAndTransactionId,
  getCardBrandFromPaymentMethodDetails,
  shouldCaptureOnZeroTipValidation,
  stripeCalculateAmount,
  stripeRefundIdType,
} from '../index';

// Odoo 20 source: addons/pos_stripe/models/pos_payment_method.py
// tests: addons/pos_stripe/tests/test_pos_payment_method.py

describe('terminal provider / fields / actions (pos_payment_method.py:12-25)', () => {
  test('appends stripe terminal provider', () => {
    expect(appendTerminalProviderSelection([['adyen', 'Adyen']])).toEqual([
      ['adyen', 'Adyen'],
      ['stripe', 'Stripe'],
    ]);
  });

  test('loads stripe serial number field', () => {
    expect(appendPosDataFields(['name'])).toEqual(['name', 'stripe_serial_number']);
  });

  test('exposes stripe self-order actions', () => {
    expect(appendSelfOrderActions(['open'])).toEqual([
      'open',
      'stripe_connection_token',
      'stripe_payment_intent',
      'stripe_capture_payment',
    ]);
  });
});

describe('_check_stripe_serial_number (pos_payment_method.py:27-38)', () => {
  test('empty serial is accepted', () => {
    expect(
      checkStripeSerialNumber({ serialNumber: '', conflictingRecord: { displayName: 'Other' } }),
    ).toEqual({ ok: true });
    expect(checkStripeSerialNumber({ serialNumber: null, conflictingRecord: null })).toEqual({
      ok: true,
    });
  });

  test('unique serial is accepted', () => {
    expect(checkStripeSerialNumber({ serialNumber: 'WSC1', conflictingRecord: null })).toEqual({
      ok: true,
    });
  });

  test('duplicate serial is rejected with terminal and method name', () => {
    expect(
      checkStripeSerialNumber({
        serialNumber: 'WSC513105011295',
        conflictingRecord: { displayName: 'Stripe (Main)' },
      }),
    ).toEqual({
      ok: false,
      reason: 'duplicate-serial',
      terminal: 'WSC513105011295',
      existingPaymentMethod: 'Stripe (Main)',
    });
  });
});

describe('_stripe_calculate_amount (pos_payment_method.py:53-55)', () => {
  test('converts major amount using currency rounding', () => {
    expect(stripeCalculateAmount(12.5, 0.01)).toBe(1250);
    expect(stripeCalculateAmount(1250, 1)).toBe(1250);
  });
});

describe('stripe_payment_intent params (pos_payment_method.py:62-88)', () => {
  test('builds base card-present manual-capture intent', () => {
    expect(
      buildStripePaymentIntentParams({
        amount: 12.5,
        currency: { name: 'USD', rounding: 0.01 },
        companyCountryCode: 'US',
      }),
    ).toEqual([
      ['currency', 'USD'],
      ['amount', 1250],
      ['payment_method_types[]', 'card_present'],
      ['capture_method', 'manual'],
    ]);
  });

  test('AUD in AU uses manual_preferred capture option', () => {
    const params = buildStripePaymentIntentParams({
      amount: 10,
      currency: { name: 'AUD', rounding: 0.01 },
      companyCountryCode: 'AU',
    });
    expect(params).toContainEqual([
      'payment_method_options[card_present][capture_method]',
      'manual_preferred',
    ]);
    expect(params.filter(([k]) => k === 'payment_method_types[]')).toEqual([
      ['payment_method_types[]', 'card_present'],
    ]);
  });

  test('CAD in CA adds interac_present', () => {
    const params = buildStripePaymentIntentParams({
      amount: 10,
      currency: { name: 'CAD', rounding: 0.01 },
      companyCountryCode: 'CA',
    });
    expect(params).toContainEqual(['payment_method_types[]', 'interac_present']);
  });

  test('AUD outside AU does not get manual_preferred', () => {
    const params = buildStripePaymentIntentParams({
      amount: 10,
      currency: { name: 'AUD', rounding: 0.01 },
      companyCountryCode: 'NZ',
    });
    expect(params.some(([k]) => k.includes('payment_method_options'))).toBe(false);
  });
});

describe('stripe_refund (pos_payment_method.py:90-104)', () => {
  test('detects payment intent vs charge id type', () => {
    expect(stripeRefundIdType('pi_1')).toBe('payment_intent');
    expect(stripeRefundIdType('ch_1')).toBe('charge');
  });

  test('builds refund params with absolute minor-unit amount', () => {
    expect(
      buildStripeRefundParams({ paymentIntentId: 'pi_1', amount: -12.5, currencyRounding: 0.01 }),
    ).toEqual([
      ['payment_intent', 'pi_1'],
      ['amount', 1250],
    ]);
    expect(
      buildStripeRefundParams({ paymentIntentId: 'ch_1', amount: 12.5, currencyRounding: 0.01 }),
    ).toEqual([
      ['charge', 'ch_1'],
      ['amount', 1250],
    ]);
  });
});

describe('stripe_capture_payment (pos_payment_method.py:106-131)', () => {
  test('captures without payload when amount is not provided', () => {
    expect(buildStripeCaptureRequest({ paymentIntentId: 'pi_1' })).toEqual({
      endpoint: 'payment_intents/pi_1/capture',
      data: null,
    });
  });

  test('captures a specific amount using context rounding', () => {
    expect(
      buildStripeCaptureRequest({ paymentIntentId: 'pi_1', amount: 12.5, currencyRounding: 0.01 }),
    ).toEqual({
      endpoint: 'payment_intents/pi_1/capture',
      data: { amount_to_capture: 1250 },
    });
    expect(
      buildStripeCaptureRequest({ paymentIntentId: 'pi_1', amount: 1250, currencyRounding: 1 }),
    ).toEqual({
      endpoint: 'payment_intents/pi_1/capture',
      data: { amount_to_capture: 1250 },
    });
  });

  test('defaults capture rounding to 0.01 like Odoo context default', () => {
    expect(buildStripeCaptureRequest({ paymentIntentId: 'pi_1', amount: 12.5 })).toEqual({
      endpoint: 'payment_intents/pi_1/capture',
      data: { amount_to_capture: 1250 },
    });
  });

  test('URL-encodes the payment intent id in the endpoint', () => {
    expect(buildStripeCaptureRequest({ paymentIntentId: 'pi_1/odd' }).endpoint).toBe(
      'payment_intents/pi_1%2Fodd/capture',
    );
  });
});

describe('stripe_account_mcc (pos_payment_method.py:133-139)', () => {
  test('extracts MCC from business profile', () => {
    expect(extractStripeAccountMcc({ business_profile: { mcc: '5812' } })).toBe('5812');
  });

  test('returns false when MCC is missing', () => {
    expect(extractStripeAccountMcc({ business_profile: { mcc: null } })).toBe(false);
    expect(extractStripeAccountMcc({ business_profile: null })).toBe(false);
    expect(extractStripeAccountMcc({})).toBe(false);
    expect(extractStripeAccountMcc(null)).toBe(false);
  });
});

describe('action_stripe_key (pos_payment_method.py:141-150)', () => {
  test('builds provider window action', () => {
    expect(buildStripeProviderAction(7)).toEqual({
      name: 'Stripe',
      res_model: 'payment.provider',
      type: 'ir.actions.act_window',
      view_mode: 'form',
      res_id: 7,
    });
  });
});

// JS pure decisions from addons/pos_stripe/static/src/app/payment_stripe.js

describe('getCardBrandFromPaymentMethodDetails (payment_stripe.js:211-223)', () => {
  test('prefers card_present brand', () => {
    expect(
      getCardBrandFromPaymentMethodDetails({
        card_present: { brand: 'visa' },
        interac_present: { brand: 'interac' },
      }),
    ).toBe('visa');
  });

  test('falls back to interac_present brand then empty string', () => {
    expect(getCardBrandFromPaymentMethodDetails({ interac_present: { brand: 'interac' } })).toBe(
      'interac',
    );
    expect(getCardBrandFromPaymentMethodDetails({})).toBe('');
    expect(getCardBrandFromPaymentMethodDetails(null)).toBe('');
  });
});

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
    expect(decideCaptureAfterPayment({ line: adjustableLine, config: { setTipAfterPayment: true } })).toEqual({
      action: 'defer',
      reason: 'tip-adjustable',
    });
  });

  test('captures immediately when tip-after-payment disabled', () => {
    expect(canBeAdjustedStripeLine(adjustableLine, { setTipAfterPayment: false })).toBe(false);
    expect(decideCaptureAfterPayment({ line: adjustableLine, config: { setTipAfterPayment: false } })).toEqual({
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
      canBeAdjustedStripeLine({ ...adjustableLine, cardType: 'interac' }, { setTipAfterPayment: true }),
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
      canBeAdjustedStripeLine({ ...adjustableLine, paymentProvider: 'adyen' }, { setTipAfterPayment: true }),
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
