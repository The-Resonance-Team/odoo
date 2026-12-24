import { describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';

import {
  checkWebhookSignature,
  decideWebhookRequest,
  isKnownWebhookEvent,
  LETTER_STATUS_MAPPING,
  parseWebhookEvent,
  planWebhookUpdate,
  WEBHOOK_ACCEPTED_RESPONSE,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_SIGNATURE_LENGTH,
} from '@odoo/addon-snailmail';

const SIGNING_KEY = 'test_webhook_signing_key';
const LETTER_UID = 'test-pingen-letter-uuid-1234';

// The IAP side of tests/common.py: HMAC-SHA256 hex digest of the body.
function sign(body: string, token = SIGNING_KEY): string {
  return createHmac('sha256', token).update(body).digest('hex');
}

// Source: odoo-old/addons/snailmail/controller/snailmail_webhook.py and
// tests/test_snailmail_webhook.py.
describe('checkWebhookSignature', () => {
  // :84-94.
  const body = JSON.stringify({ letter_id: LETTER_UID, status: 'delivered' });

  test('accepts the HMAC-SHA256 of the body', () => {
    expect(
      checkWebhookSignature({ signToken: SIGNING_KEY, signature: sign(body), payload: body }),
    ).toBe(true);
  });

  test('accepts a binary body', () => {
    const payload = new TextEncoder().encode(body);
    expect(checkWebhookSignature({ signToken: SIGNING_KEY, signature: sign(body), payload })).toBe(
      true,
    );
  });

  test('refuses a wrong signature', () => {
    expect(
      checkWebhookSignature({ signToken: SIGNING_KEY, signature: 'a'.repeat(64), payload: body }),
    ).toBe(false);
  });

  test('refuses a signature that is not 64 characters', () => {
    expect(checkWebhookSignature({ signToken: SIGNING_KEY, signature: 'abc', payload: body })).toBe(
      false,
    );
    expect(checkWebhookSignature({ signToken: SIGNING_KEY, signature: null, payload: body })).toBe(
      false,
    );
  });

  test('refuses a missing signing token', () => {
    expect(checkWebhookSignature({ signToken: null, signature: sign(body), payload: body })).toBe(
      false,
    );
    expect(checkWebhookSignature({ signToken: '', signature: sign(body), payload: body })).toBe(
      false,
    );
  });

  test('keeps the header name and digest length', () => {
    expect(WEBHOOK_SIGNATURE_HEADER).toBe('odoo-iap-signature');
    expect(WEBHOOK_SIGNATURE_LENGTH).toBe(64);
  });
});

describe('webhook event', () => {
  // :14-17, :35-44.
  test('only delivered and undeliverable are known event types', () => {
    expect(LETTER_STATUS_MAPPING).toEqual({
      undeliverable: 'Letter was unable to be delivered',
      delivered: 'Letter is delivered successfully',
    });
    expect(isKnownWebhookEvent('delivered')).toBe(true);
    expect(isKnownWebhookEvent('undeliverable')).toBe(true);
    expect(isKnownWebhookEvent('unknown_event')).toBe(false);
  });

  test('letter_id and status are required', () => {
    expect(parseWebhookEvent({ letter_id: LETTER_UID, status: 'delivered' })).toEqual({
      letterUid: LETTER_UID,
      status: 'delivered',
      reason: null,
    });
    expect(parseWebhookEvent({ status: 'delivered' })).toBeNull();
    expect(parseWebhookEvent({ letter_id: LETTER_UID })).toBeNull();
    expect(parseWebhookEvent({})).toBeNull();
    expect(parseWebhookEvent(null)).toBeNull();
  });

  test('keeps the reason when given', () => {
    expect(
      parseWebhookEvent({ letter_id: LETTER_UID, status: 'undeliverable', reason: 'Moved' }),
    ).toEqual({ letterUid: LETTER_UID, status: 'undeliverable', reason: 'Moved' });
  });
});

describe('planWebhookUpdate', () => {
  // :60-79.
  test('a delivered letter is sent', () => {
    expect(planWebhookUpdate('delivered')).toEqual({
      letter: { state: 'sent', errorCode: null },
      notification: { notificationStatus: 'sent', failureType: null, failureReason: null },
    });
  });

  test('an undeliverable letter is an error with a bounce notification', () => {
    expect(planWebhookUpdate('undeliverable', 'Recipient moved to a new address')).toEqual({
      letter: {
        state: 'error',
        errorCode: 'LETTER_UNDELIVERABLE',
        infoMsg: 'Recipient moved to a new address',
      },
      notification: {
        notificationStatus: 'bounce',
        failureType: 'sn_undeliverable',
        failureReason: 'Undeliverable letter',
      },
    });
  });

  test('the undeliverable info message defaults to the status mapping', () => {
    expect(planWebhookUpdate('undeliverable').letter.infoMsg).toBe(
      'Letter was unable to be delivered',
    );
  });

  test('an unmapped status writes nothing', () => {
    expect(planWebhookUpdate('other')).toEqual({ letter: {}, notification: {} });
  });
});

describe('decideWebhookRequest', () => {
  // :22-82 and the Odoo test test_webhook_error_management.
  const body = '{}';
  const base = {
    signingKey: SIGNING_KEY,
    signature: sign(body),
    payload: body,
    eventType: 'delivered',
    event: { letter_id: LETTER_UID, status: 'delivered' } as Record<string, unknown>,
    letterFound: true,
    recordFound: true,
  };

  test('accepts a valid delivered event', () => {
    expect(decideWebhookRequest(base)).toEqual({
      kind: 'accept',
      event: { letterUid: LETTER_UID, status: 'delivered', reason: null },
      update: {
        letter: { state: 'sent', errorCode: null },
        notification: { notificationStatus: 'sent', failureType: null, failureReason: null },
      },
    });
  });

  test('rejects a missing signing key', () => {
    expect(decideWebhookRequest({ ...base, signingKey: null })).toEqual({
      kind: 'reject',
      reason: 'missing-signing-key',
    });
  });

  test('rejects an invalid signature', () => {
    expect(decideWebhookRequest({ ...base, signature: 'a'.repeat(64) })).toEqual({
      kind: 'reject',
      reason: 'invalid-signature',
    });
  });

  test('rejects an invalid event type', () => {
    expect(decideWebhookRequest({ ...base, eventType: 'unknown_event' })).toEqual({
      kind: 'reject',
      reason: 'invalid-event-type',
    });
  });

  test('rejects a missing letter_id, a missing status and an empty payload', () => {
    for (const event of [{ status: 'delivered' }, { letter_id: LETTER_UID }, {}]) {
      expect(decideWebhookRequest({ ...base, event })).toEqual({
        kind: 'reject',
        reason: 'invalid-payload',
      });
    }
  });

  test('rejects an unknown letter or record', () => {
    expect(decideWebhookRequest({ ...base, letterFound: false })).toEqual({
      kind: 'reject',
      reason: 'letter-not-found',
    });
    expect(decideWebhookRequest({ ...base, recordFound: false })).toEqual({
      kind: 'reject',
      reason: 'record-not-found',
    });
  });

  test('the accepted response body is [accepted]', () => {
    expect(WEBHOOK_ACCEPTED_RESPONSE).toBe('[accepted]');
  });
});
