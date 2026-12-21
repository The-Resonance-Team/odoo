import { describe, expect, test } from 'bun:test';

import {
  applyStripeFeatureSupport,
  buildWebhookCreationPayload,
  checkConnectedAccountIsLive,
  checkOnboardingOfLiveProviderIsCompleted,
  getStripeCountry,
  getStripeDefaultPaymentMethodCodes,
  getStripeWebhookUrl,
  HANDLED_WEBHOOK_EVENTS,
  planOnboardingAction,
  planWebhookCreation,
} from '../index';

// Odoo 20 source: addons/payment_stripe/models/payment_provider.py.

describe('applyStripeFeatureSupport (payment_provider.py:46-56)', () => {
  test('enables the Stripe features', () => {
    expect(applyStripeFeatureSupport()).toEqual({
      supportExpressCheckout: true,
      supportManualCapture: 'full_only',
      supportRefund: 'partial',
      supportTokenization: true,
    });
  });

  test('keeps the fields of the base compute', () => {
    expect(applyStripeFeatureSupport({ supportRefund: 'none' })).toMatchObject({
      supportRefund: 'partial',
      supportManualCapture: 'full_only',
    });
  });
});

describe('getStripeDefaultPaymentMethodCodes (payment_provider.py:129-135)', () => {
  test('card is the default', () => {
    expect([...getStripeDefaultPaymentMethodCodes()]).toEqual(['card']);
  });
});

describe('getStripeCountry (payment_provider.py:385-396)', () => {
  test('maps outlying territories to the parent territory', () => {
    expect(getStripeCountry('RE')).toBe('FR');
    expect(getStripeCountry('GP')).toBe('FR');
  });

  test('keeps other codes and missing values', () => {
    expect(getStripeCountry('US')).toBe('US');
    expect(getStripeCountry('')).toBe('');
    expect(getStripeCountry(null)).toBeNull();
    expect(getStripeCountry(undefined)).toBeNull();
  });
});

describe('connection constraints (payment_provider.py:59-111)', () => {
  test('a connected account cannot be in test mode', () => {
    expect(checkConnectedAccountIsLive({ isLive: false, hasConnectedAccount: true })).toBe(
      'You cannot set the provider to test mode while it is linked with your Stripe account.',
    );
    expect(checkConnectedAccountIsLive({ isLive: true, hasConnectedAccount: true })).toBeNull();
    expect(checkConnectedAccountIsLive({ isLive: false, hasConnectedAccount: false })).toBeNull();
  });

  test('a live provider cannot have an ongoing onboarding', () => {
    expect(
      checkOnboardingOfLiveProviderIsCompleted({ isLive: true, onboardingIsOngoing: true }),
    ).toBe(
      'You cannot set the provider to live mode until your onboarding to Stripe is completed.',
    );
    expect(
      checkOnboardingOfLiveProviderIsCompleted({ isLive: false, onboardingIsOngoing: true }),
    ).toBeNull();
  });
});

describe('planOnboardingAction (payment_provider.py:138-195)', () => {
  test('a supported company country starts the account link flow', () => {
    expect(planOnboardingAction({ countryCode: 'US', isLive: false })).toEqual({
      kind: 'create_account_link',
    });
    expect(planOnboardingAction({ countryCode: 'RE', isLive: false })).toEqual({
      kind: 'create_account_link',
    });
  });

  test('a live provider closes the window', () => {
    expect(planOnboardingAction({ countryCode: 'US', isLive: true })).toEqual({
      kind: 'close_window',
    });
  });

  test('an unsupported or missing country redirects to the warning', () => {
    const unsupported = {
      kind: 'unsupported_country',
      message:
        'Stripe Connect is not available in your country, please use another payment provider.',
    };
    expect(planOnboardingAction({ countryCode: 'AQ', isLive: false })).toEqual(unsupported);
    expect(planOnboardingAction({ countryCode: null, isLive: false })).toEqual(unsupported);
  });
});

describe('planWebhookCreation (payment_provider.py:198-238)', () => {
  test('an existing webhook secret is a warning', () => {
    expect(planWebhookCreation({ hasWebhookSecret: true, hasSecretKey: false })).toEqual({
      kind: 'already_configured',
      notificationType: 'warning',
      message: 'Your Stripe Webhook is already set up.',
    });
  });

  test('a missing secret key is an error', () => {
    expect(planWebhookCreation({ hasWebhookSecret: false, hasSecretKey: false })).toEqual({
      kind: 'missing_secret_key',
      notificationType: 'danger',
      message: 'You cannot create a Stripe Webhook if your Stripe Secret Key is not set.',
    });
  });

  test('otherwise the webhook is created', () => {
    expect(planWebhookCreation({ hasWebhookSecret: false, hasSecretKey: true })).toEqual({
      kind: 'create',
      notificationType: 'info',
      message: 'You Stripe Webhook was successfully set up!',
    });
  });
});

describe('buildWebhookCreationPayload (payment_provider.py:218-226)', () => {
  test('sends the URL, every handled event and the API version', () => {
    expect(buildWebhookCreationPayload('https://example.com/payment/stripe/webhook')).toEqual({
      url: 'https://example.com/payment/stripe/webhook',
      'enabled_events[]': HANDLED_WEBHOOK_EVENTS,
      api_version: '2019-05-16',
    });
  });
});

describe('getStripeWebhookUrl (payment_provider.py:273-275)', () => {
  test('is the webhook route under the base URL', () => {
    expect(getStripeWebhookUrl('http://localhost:8069')).toBe(
      'http://localhost:8069/payment/stripe/webhook',
    );
  });
});
