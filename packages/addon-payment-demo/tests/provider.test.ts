import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  DEMO_PROVIDER_CODE,
  DEMO_PROVIDER_FEATURE_SUPPORT,
  DEMO_PROVIDER_LABEL,
  DEMO_PROVIDER_LIVE_ERROR,
  defaultPaymentMethodCodes,
  demoFeatureSupport,
  demoProviderMustNotBeLive,
  isDemoProvider,
} from '@odoo/addon-payment-demo';

describe('payment.provider (models/payment_provider.py)', () => {
  test('the Demo selection entry is demo/Demo (:12)', () => {
    expect(DEMO_PROVIDER_CODE).toBe('demo');
    expect(DEMO_PROVIDER_LABEL).toBe('Demo');
  });

  test('_compute_feature_support_fields forces the Demo capabilities (:16-24)', () => {
    expect(demoFeatureSupport('demo')).toEqual({
      supportExpressCheckout: true,
      supportManualCapture: 'partial',
      supportRefund: 'partial',
      supportTokenization: true,
    });
    expect(demoFeatureSupport('stripe')).toBeNull();
    expect(DEMO_PROVIDER_FEATURE_SUPPORT.supportManualCapture).toBe('partial');
    expect(DEMO_PROVIDER_FEATURE_SUPPORT.supportRefund).toBe('partial');
  });

  test('_check_demo_is_not_live only raises for a live Demo provider (:28-31)', () => {
    expect(demoProviderMustNotBeLive('demo', true)).toBe(true);
    expect(demoProviderMustNotBeLive('demo', false)).toBe(false);
    expect(demoProviderMustNotBeLive('stripe', true)).toBe(false);
    expect(DEMO_PROVIDER_LIVE_ERROR).toBe('Demo providers must never be set in live mode.');
  });

  test('_get_default_payment_method_codes returns {demo} or defers (:35-40, const.py:4)', () => {
    expect(defaultPaymentMethodCodes('demo')).toEqual(new Set(['demo']));
    expect(DEFAULT_PAYMENT_METHOD_CODES).toEqual(new Set(['demo']));
    expect(defaultPaymentMethodCodes('stripe')).toBeNull();
  });

  test('isDemoProvider compares the code exactly', () => {
    expect(isDemoProvider('demo')).toBe(true);
    expect(isDemoProvider('Demo')).toBe(false);
  });
});
