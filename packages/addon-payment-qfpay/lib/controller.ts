// QFPay controller decisions.
// Source: addons/payment_qfpay/controllers/main.py:12-55 and
// addons/payment/utils.py:248-263 (Odoo 20 @ 67611077d3ee).

import { HANDLED_WEBHOOK_EVENTS } from './const';

/**
 * `qfpay_return_from_checkout` (controllers/main.py:14-22): transactions in a
 * final state are not queried again. Whether a transaction was found stays in
 * the caller.
 */
export function shouldQueryOnReturn(state: string): boolean {
  return state !== 'done' && state !== 'cancel';
}

/** `request.get_json_data()` checked with `isinstance(data, dict)` (main.py:29-37). */
export type ParsedWebhookBody =
  | { readonly status: 'valid'; readonly data: Readonly<Record<string, unknown>> }
  | { readonly status: 'invalid' };

export function parseWebhookBody(rawBody: string): ParsedWebhookBody {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { status: 'invalid' };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { status: 'invalid' };
  }
  return { status: 'valid', data: parsed as Readonly<Record<string, unknown>> };
}

/** `data['notify_type'] in const.HANDLED_WEBHOOK_EVENTS` (main.py:40). */
export function isHandledWebhookEvent(notifyType: unknown): boolean {
  return (
    typeof notifyType === 'string' &&
    (HANDLED_WEBHOOK_EVENTS as readonly string[]).includes(notifyType)
  );
}

export type SignatureVerification = 'valid' | 'missing' | 'invalid';

// Best-effort constant-time comparison: JS does not guarantee timing, but the
// loop always runs to the longer length instead of stopping at a difference.
function constantTimeEqual(left: string, right: string): boolean {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

/**
 * `payment_utils.verify_signature` (payment/utils.py:248-263): a missing
 * received signature is distinct from a mismatch; Odoo raises Forbidden for
 * both.
 */
export function verifySignature(
  receivedSignature: string | null | undefined,
  expectedSignature: string | null | undefined,
): SignatureVerification {
  if (!receivedSignature) {
    return 'missing';
  }
  if (!expectedSignature || !constantTimeEqual(receivedSignature, expectedSignature)) {
    return 'invalid';
  }
  return 'valid';
}

export type WebhookAction = 'reject' | 'ignore' | 'process';

export interface WebhookDecisionInput {
  readonly body: ParsedWebhookBody;
  readonly transactionFound: boolean;
  readonly receivedSignature?: string | null;
  readonly expectedSignature?: string | null;
}

/**
 * `qfpay_webhook` (controllers/main.py:24-55): reject malformed bodies,
 * ignore unhandled notification types and unknown transactions, and process
 * only a matching signature. A missing notify_type is ignored here, where
 * Odoo would raise KeyError.
 */
export function webhookAction(input: WebhookDecisionInput): WebhookAction {
  if (input.body.status === 'invalid') {
    return 'reject';
  }
  if (!isHandledWebhookEvent(input.body.data.notify_type)) {
    return 'ignore';
  }
  if (!input.transactionFound) {
    return 'ignore';
  }
  return verifySignature(input.receivedSignature, input.expectedSignature) === 'valid'
    ? 'process'
    : 'reject';
}
