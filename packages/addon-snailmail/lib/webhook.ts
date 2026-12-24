// Pure ports of the snailmail webhook decisions.
// Source: odoo-old/addons/snailmail/controller/snailmail_webhook.py (pinned
// 67611077d3ee):
// - module constants              :12-17
// - SnailmailWebhookController.snailmail_webhook :20-82
// - _check_signature              :84-94
// The HTTP route, the JSON parsing, the record lookups, the writes and the
// response object stay in the caller.

import { createHmac, timingSafeEqual } from 'node:crypto';

import type { LetterUpdatePlan } from './letter-print';

/** English source messages of the letter status mapping (:14-17). */
export const LETTER_STATUS_MAPPING: Readonly<Record<string, string>> = {
  undeliverable: 'Letter was unable to be delivered',
  delivered: 'Letter is delivered successfully',
};

/** The body returned on success (:81). */
export const WEBHOOK_ACCEPTED_RESPONSE = '[accepted]';

/** The header IAP signs the raw body with (:89). */
export const WEBHOOK_SIGNATURE_HEADER = 'odoo-iap-signature';

/** The hex digest length the controller requires (:90). */
export const WEBHOOK_SIGNATURE_LENGTH = 64;

export interface WebhookSignatureValues {
  /** snailmail.webhook_signing_key from ir.config_parameter. */
  readonly signToken?: string | null;
  /** The odoo-iap-signature header. */
  readonly signature?: string | null;
  /** The raw request body. */
  readonly payload: string | Uint8Array;
}

/**
 * _check_signature (:84-94): a missing token or a signature that is not a
 * 64-character hex digest is refused, then the HMAC-SHA256 of the body must
 * match in constant time.
 */
export function checkWebhookSignature(values: WebhookSignatureValues): boolean {
  const signToken = values.signToken;
  if (!signToken) {
    return false;
  }
  const signature = values.signature;
  if (!signature || signature.length !== WEBHOOK_SIGNATURE_LENGTH) {
    return false;
  }
  const expected = createHmac('sha256', signToken).update(values.payload).digest('hex');
  const expectedBytes = new TextEncoder().encode(expected);
  const signatureBytes = new TextEncoder().encode(signature);
  return timingSafeEqual(expectedBytes, signatureBytes);
}

/** `event_type not in LETTER_STATUS_MAPPING` (:35). */
export function isKnownWebhookEvent(eventType: string): boolean {
  return Object.hasOwn(LETTER_STATUS_MAPPING, eventType);
}

export interface WebhookEvent {
  /** The Pingen letter id, matched against snailmail.letter.letter_uid. */
  readonly letterUid: string;
  readonly status: string;
  /** The event's reason when present; null or absent means not given. */
  readonly reason?: string | null;
}

/** The event payload validation of :40-44; a missing letter_id or status is invalid. */
export function parseWebhookEvent(event?: Record<string, unknown> | null): WebhookEvent | null {
  const letterUid = event?.letter_id;
  const status = event?.status;
  if (!letterUid || !status) {
    return null;
  }
  const reason = event?.reason;
  return {
    letterUid: String(letterUid),
    status: String(status),
    reason: reason == null ? null : String(reason),
  };
}

export type WebhookRejectionReason =
  | 'missing-signing-key'
  | 'invalid-signature'
  | 'invalid-event-type'
  | 'invalid-payload'
  | 'letter-not-found'
  | 'record-not-found';

export interface WebhookRequestValues {
  readonly signingKey?: string | null;
  readonly signature?: string | null;
  readonly payload: string | Uint8Array;
  readonly eventType: string;
  readonly event?: Record<string, unknown> | null;
  /** Whether a letter matches letter_uid (:48-52). */
  readonly letterFound: boolean;
  /** Whether the letter's model/res_id record exists (:54-58). */
  readonly recordFound: boolean;
}

export type WebhookDecision =
  | { readonly kind: 'reject'; readonly reason: WebhookRejectionReason }
  | {
      readonly kind: 'accept';
      readonly event: WebhookEvent;
      readonly update: LetterUpdatePlan;
    };

/**
 * The controller flow (:22-82): key, signature, event type, payload, letter
 * and record lookups, in that order. Every failure is request.not_found()
 * (404), which the caller renders.
 */
export function decideWebhookRequest(values: WebhookRequestValues): WebhookDecision {
  if (!values.signingKey) {
    return { kind: 'reject', reason: 'missing-signing-key' };
  }
  if (
    !checkWebhookSignature({
      signToken: values.signingKey,
      signature: values.signature,
      payload: values.payload,
    })
  ) {
    return { kind: 'reject', reason: 'invalid-signature' };
  }
  if (!isKnownWebhookEvent(values.eventType)) {
    return { kind: 'reject', reason: 'invalid-event-type' };
  }
  const event = parseWebhookEvent(values.event);
  if (!event) {
    return { kind: 'reject', reason: 'invalid-payload' };
  }
  if (!values.letterFound) {
    return { kind: 'reject', reason: 'letter-not-found' };
  }
  if (!values.recordFound) {
    return { kind: 'reject', reason: 'record-not-found' };
  }
  return { kind: 'accept', event, update: planWebhookUpdate(event.status, event.reason) };
}

/**
 * The letter and notification values of :60-79. A delivered letter is sent;
 * an undeliverable one is an error with a bounce notification. Another
 * status writes nothing, as in the source.
 */
export function planWebhookUpdate(status: string, reason?: string | null): LetterUpdatePlan {
  if (status === 'delivered') {
    return {
      letter: { state: 'sent', errorCode: null },
      notification: {
        notificationStatus: 'sent',
        failureType: null,
        failureReason: null,
      },
    };
  }
  if (status === 'undeliverable') {
    return {
      letter: {
        state: 'error',
        errorCode: 'LETTER_UNDELIVERABLE',
        infoMsg: reason ?? LETTER_STATUS_MAPPING.undeliverable,
      },
      notification: {
        notificationStatus: 'bounce',
        failureType: 'sn_undeliverable',
        failureReason: 'Undeliverable letter',
      },
    };
  }
  return { letter: {}, notification: {} };
}
