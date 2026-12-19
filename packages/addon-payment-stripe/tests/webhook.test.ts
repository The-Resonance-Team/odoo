import { describe, expect, test } from 'bun:test';

import {
  collectProcessedRefundIds,
  includePaymentIntentInPaymentData,
  includeRefundInPaymentData,
  includeSetupIntentInPaymentData,
  nextRefundPageRequest,
  parseSignatureHeader,
  planWebhookEvent,
  refundTransactionAmount,
  shouldProcessRefundEvent,
  unprocessedRefunds,
  verifyWebhookSignature,
  WEBHOOK_AGE_TOLERANCE,
} from '../index';

// Odoo 20 source: addons/payment_stripe/controllers/main.py:23-260 and
// addons/payment_stripe/tests/common.py, test_processing_flows.py.

const WEBHOOK_SECRET = 'whsec_vG1fL6CMUouQ7cObF2VJprLVXT5jBLxB';
const NOW = 1770995301; // 2026-02-13 15:08:21 UTC, the frozen test time.
const TIMESTAMP = 1770995241; // One minute earlier.
const VALID_SIGNATURE = '784393e05d0740e61283ff81eb3738b3355a67e031bf465e92ebd0f424478a26';

describe('verifyWebhookSignature (main.py:218-260)', () => {
  test('accepts the signature of the Odoo test vector', () => {
    expect(
      verifyWebhookSignature({
        payload: '',
        signatureHeader: `v1=${VALID_SIGNATURE},t=${TIMESTAMP}`,
        webhookSecret: WEBHOOK_SECRET,
        now: NOW,
      }),
    ).toEqual({ valid: true });
  });

  test('rejects an invalid signature', () => {
    expect(
      verifyWebhookSignature({
        payload: '',
        signatureHeader: `v1=Wrong,t=${TIMESTAMP}`,
        webhookSecret: WEBHOOK_SECRET,
        now: NOW,
      }),
    ).toEqual({ valid: false, reason: 'invalid_signature' });
  });

  test('rejects a changed payload', () => {
    expect(
      verifyWebhookSignature({
        payload: 'tampered',
        signatureHeader: `v1=${VALID_SIGNATURE},t=${TIMESTAMP}`,
        webhookSecret: WEBHOOK_SECRET,
        now: NOW,
      }),
    ).toEqual({ valid: false, reason: 'invalid_signature' });
  });

  test('rejects a missing secret', () => {
    expect(
      verifyWebhookSignature({
        payload: '',
        signatureHeader: `v1=${VALID_SIGNATURE},t=${TIMESTAMP}`,
        webhookSecret: null,
        now: NOW,
      }),
    ).toEqual({ valid: false, reason: 'missing_secret' });
  });

  test('rejects a missing timestamp', () => {
    expect(
      verifyWebhookSignature({
        payload: '',
        signatureHeader: 'v1=Test_Signature',
        webhookSecret: WEBHOOK_SECRET,
        now: NOW,
      }),
    ).toEqual({ valid: false, reason: 'missing_timestamp' });
  });

  test('rejects a missing signature', () => {
    expect(
      verifyWebhookSignature({
        payload: '',
        signatureHeader: `t=${TIMESTAMP}`,
        webhookSecret: WEBHOOK_SECRET,
        now: NOW,
      }),
    ).toEqual({ valid: false, reason: 'missing_signature' });
  });

  test('rejects an outdated timestamp', () => {
    expect(
      verifyWebhookSignature({
        payload: '',
        signatureHeader: `v1=${VALID_SIGNATURE},t=${NOW - WEBHOOK_AGE_TOLERANCE - 1}`,
        webhookSecret: WEBHOOK_SECRET,
        now: NOW,
      }),
    ).toEqual({ valid: false, reason: 'outdated' });
  });
});

describe('parseSignatureHeader (main.py:234-235)', () => {
  test('splits the comma-separated key=value entries', () => {
    expect(parseSignatureHeader('v1=abc,t=123')).toEqual({ v1: 'abc', t: '123' });
    expect(parseSignatureHeader(null)).toEqual({});
  });
});

describe('planWebhookEvent (main.py:101-110)', () => {
  test('routes handled event types', () => {
    expect(
      planWebhookEvent({
        type: 'payment_intent.succeeded',
        data: { object: { id: 'pi_1', description: 'TX1' } },
      }),
    ).toEqual({ handled: true, kind: 'payment_intent', reference: 'TX1', objectId: 'pi_1' });
    expect(planWebhookEvent({ type: 'setup_intent.succeeded' }).kind).toBe('setup_intent');
    expect(planWebhookEvent({ type: 'charge.refunded' }).kind).toBe('refund_created');
    expect(planWebhookEvent({ type: 'charge.refund.updated' }).kind).toBe('refund_updated');
  });

  test('ignores unhandled event types', () => {
    expect(planWebhookEvent({ type: 'customer.created' })).toEqual({
      handled: false,
      kind: 'ignored',
      reference: null,
      objectId: null,
    });
  });
});

describe('payment data inclusion (main.py:183-199)', () => {
  test('intents include their payment method', () => {
    expect(
      includePaymentIntentInPaymentData({ id: 'pi_1', payment_method: { id: 'pm_1' } }),
    ).toEqual({
      payment_intent: { id: 'pi_1', payment_method: { id: 'pm_1' } },
      payment_method: { id: 'pm_1' },
    });
    expect(includePaymentIntentInPaymentData({ id: 'pi_1' }).payment_method).toBeNull();
  });

  test('setup intents and refunds are included under their keys', () => {
    expect(includeSetupIntentInPaymentData({ id: 'seti_1', payment_method: 'pm_1' })).toEqual({
      setup_intent: { id: 'seti_1', payment_method: 'pm_1' },
      payment_method: 'pm_1',
    });
    expect(includeRefundInPaymentData({ id: 're_1' })).toEqual({ refund: { id: 're_1' } });
  });
});

describe('refund webhook decisions (main.py:151-176, 201-215)', () => {
  test('an uncaptured (voided) charge is not processed', () => {
    expect(shouldProcessRefundEvent({ captured: true })).toBe(true);
    expect(shouldProcessRefundEvent({ captured: false })).toBe(false);
    expect(shouldProcessRefundEvent({})).toBe(false);
  });

  test('already processed refunds are filtered out', () => {
    expect(unprocessedRefunds([{ id: 're_1' }, { id: 're_2' }], new Set(['re_1']))).toEqual([
      { id: 're_2' },
    ]);
  });

  test('the next refunds page continues after the last refund', () => {
    expect(
      nextRefundPageRequest({
        id: 'ch_1',
        refunds: { has_more: true, data: [{ id: 're_1' }, { id: 're_2' }] },
      }),
    ).toEqual({ charge: 'ch_1', starting_after: 're_2', limit: 100 });
    expect(
      nextRefundPageRequest({ id: 'ch_1', refunds: { has_more: false, data: [{ id: 're_1' }] } }),
    ).toBeNull();
  });

  test('processed ids include refunds of capture children', () => {
    expect(
      [
        ...collectProcessedRefundIds([
          { operation: 'refund', providerReference: 're_1' },
          {
            operation: 'online_direct',
            providerReference: 'pi_capture',
            children: [
              { operation: 'refund', providerReference: 're_2' },
              { operation: 'online_direct', providerReference: 'pi_2' },
            ],
          },
        ]),
      ].sort(),
    ).toEqual(['re_1', 're_2']);
  });

  test('a refund object amount is converted to major units', () => {
    expect(refundTransactionAmount(1234, { name: 'USD', decimalPlaces: 2 })).toBe(12.34);
  });
});
