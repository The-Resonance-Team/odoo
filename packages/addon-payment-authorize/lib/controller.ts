// Pure decisions of the Authorize.Net controllers and webhook.
// Source: odoo-old/addons/payment_authorize/controllers/main.py
//   authorize_payment :20-49
//   authorize_webhook :50-90
// The access-token check, the ORM search, the signature primitive and the
// record updates stay in the caller.

import { asObject, type JsonObject } from './api';
import { HANDLED_WEBHOOK_EVENTS, WEBHOOK_EVENT_TYPE_MAPPING } from './config';
import { PaymentAuthorizeError } from './errors';

/** What the direct-payment controller does next (:20-49). */
export type PaymentRequestPlan =
  | { readonly action: 'record'; readonly paymentData: { readonly response: JsonObject } }
  | { readonly action: 'error'; readonly message: string };

/**
 * `authorize_payment` (:20-49): a tampered request or an unknown transaction
 * raises; otherwise the API response is recorded on the transaction. The
 * access-token check and the transaction search are the caller's inputs.
 */
export function planPaymentRequest(input: {
  readonly accessTokenValid: boolean;
  readonly transactionFound: boolean;
  readonly responseContent: JsonObject;
}): PaymentRequestPlan {
  if (!input.accessTokenValid) {
    return { action: 'error', message: 'Received tampered payment request data.' };
  }
  if (!input.transactionFound) {
    return { action: 'error', message: 'Transaction not found.' };
  }
  return { action: 'record', paymentData: { response: input.responseContent } };
}

/**
 * `authorize_webhook` (:67-77): the received signature is the part after the
 * first '=' of the X-ANET-Signature header, upper-cased. A missing header means
 * no signature; a header without '=' raises IndexError in Odoo and is null here.
 */
export function parseWebhookSignatureHeader(header: string | null | undefined): string | null {
  if (!header) {
    return null;
  }
  const separator = header.indexOf('=');
  if (separator === -1) {
    return null;
  }
  return header.slice(separator + 1).toUpperCase();
}

/**
 * The HMAC-SHA512 primitive `hmac.new(key, body, hashlib.sha512).hexdigest()`
 * (:71-77) is injected: the addon package stays platform-free and the caller
 * owns the crypto implementation.
 */
export type WebhookSigner = (signatureKey: string, body: string) => string;

/** Constant-time string comparison, like Odoo's `consteq`. */
export function constantTimeEqual(left: string, right: string): boolean {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

export interface WebhookSignatureCheck {
  readonly receivedSignature: string | null;
  readonly expectedSignature: string;
  readonly valid: boolean;
}

/** Parse, sign and compare the webhook signature (:67-77). */
export function checkWebhookSignature(input: {
  readonly header: string | null | undefined;
  readonly signatureKey: string;
  readonly body: string;
  readonly signer: WebhookSigner;
}): WebhookSignatureCheck {
  const receivedSignature = parseWebhookSignatureHeader(input.header);
  const expectedSignature = input.signer(input.signatureKey, input.body).toUpperCase();
  return {
    receivedSignature,
    expectedSignature,
    valid: receivedSignature !== null && constantTimeEqual(receivedSignature, expectedSignature),
  };
}

/**
 * `payment_utils.verify_signature` (addons/payment/utils.py:248-263): a missing
 * or invalid signature is refused. Odoo raises Forbidden without a message;
 * the port raises a typed error with the logged reason.
 */
export function assertWebhookSignature(check: WebhookSignatureCheck): void {
  if (check.receivedSignature === null) {
    throw new PaymentAuthorizeError(
      'webhook-signature-missing',
      'Received payment data with missing signature.',
    );
  }
  if (!check.valid) {
    throw new PaymentAuthorizeError(
      'webhook-signature-invalid',
      'Received payment data with invalid signature.',
    );
  }
}

/**
 * `authorize_webhook` (:62-66): only a handled event, a found transaction and
 * the provider's own webhook id are processed. Odoo compares with ==, so two
 * missing ids are equal.
 */
export function shouldHandleWebhook(input: {
  readonly eventType: string;
  readonly webhookId: string | null | undefined;
  readonly providerWebhookId: string | null | undefined;
  readonly transactionFound: boolean;
}): boolean {
  return (
    HANDLED_WEBHOOK_EVENTS.has(input.eventType) &&
    input.transactionFound &&
    (input.webhookId ?? null) === (input.providerWebhookId ?? null)
  );
}

/**
 * `authorize_webhook` (:81-88): the webhook payload restructured like a
 * transaction API response. `str(None)` is 'None' in Python.
 */
export function webhookPaymentData(
  eventType: string,
  payload: JsonObject | null | undefined,
): { readonly response: JsonObject } | null {
  const xType = WEBHOOK_EVENT_TYPE_MAPPING[eventType];
  if (!xType) {
    return null;
  }
  const data = asObject(payload) ?? {};
  return {
    response: {
      x_response_code: data.responseCode == null ? 'None' : String(data.responseCode),
      x_trans_id: data.id ?? null,
      x_type: xType,
    },
  };
}
