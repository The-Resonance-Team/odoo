import { describe, expect, test } from 'bun:test';

import {
  oauthProviderValues,
  providerFormPath,
  returnRedirectPlan,
  webhookPlan,
} from '@odoo/addon-payment-razorpay';

// controllers/main.py and controllers/onboarding.py (Odoo 20 @ 67611077d3ee).
describe('return from checkout', () => {
  test('complete redirect data verifies the signature and records the payment id', () => {
    expect(
      returnRedirectPlan(
        {
          razorpay_payment_id: 'pay_123',
          razorpay_order_id: 'order_789',
          razorpay_signature: 'sig',
        },
        'INV/1',
      ),
    ).toEqual({
      kind: 'verify',
      reference: 'INV/1',
      receivedSignature: 'sig',
      signatureData: { razorpay_order_id: 'order_789', razorpay_payment_id: 'pay_123' },
      paymentData: { razorpay_payment_id: 'pay_123' },
    });
  });

  test('a cancelled or failed payment is not processed', () => {
    expect(returnRedirectPlan({ razorpay_payment_id: 'pay_123' }, 'INV/1')).toEqual({
      kind: 'none',
    });
  });
});

describe('webhook', () => {
  test('a handled payment event verifies the payment entity', () => {
    expect(
      webhookPlan(
        {
          event: 'payment.captured',
          payload: { payment: { entity: { id: 'pay_123', status: 'captured' } } },
        },
        'sig',
      ),
    ).toEqual({
      kind: 'verify',
      entityType: 'payment',
      entityData: { id: 'pay_123', status: 'captured', entity_type: 'payment' },
      receivedSignature: 'sig',
    });
  });

  test('a handled refund event verifies the refund entity', () => {
    expect(
      webhookPlan(
        { event: 'refund.processed', payload: { refund: { entity: { id: 'rfd_456' } } } },
        null,
      ),
    ).toEqual({
      kind: 'verify',
      entityType: 'refund',
      entityData: { id: 'rfd_456', entity_type: 'refund' },
      receivedSignature: null,
    });
  });

  test('an unhandled event is ignored', () => {
    expect(webhookPlan({ event: 'payment.unknown' }, 'sig')).toEqual({ kind: 'ignored' });
  });

  test('missing payload entity data is an empty entity', () => {
    expect(webhookPlan({ event: 'payment.failed' }, 'sig')).toMatchObject({
      entityData: { entity_type: 'payment' },
    });
  });
});

describe('OAuth return', () => {
  test('the provider write values reset the keys and save the OAuth tokens', () => {
    expect(
      oauthProviderValues(
        {
          razorpay_account_id: 'acc_1',
          public_token: 'pub',
          refresh_token: 'ref',
          access_token: 'tok',
          expires_in: '1800',
        },
        new Date(2024, 0, 1, 0, 0, 0),
      ),
    ).toEqual({
      razorpay_key_id: null,
      razorpay_key_secret: null,
      razorpay_webhook_secret: null,
      razorpay_account_id: 'acc_1',
      razorpay_public_token: 'pub',
      razorpay_refresh_token: 'ref',
      razorpay_access_token: 'tok',
      razorpay_access_token_expiry: new Date(2024, 0, 1, 0, 30, 0),
      is_live: true,
      is_published: true,
    });
  });

  test('the provider form path', () => {
    expect(providerFormPath(7, 42)).toBe('/odoo/action-7/42');
  });
});
