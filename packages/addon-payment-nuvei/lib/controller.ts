// Pure port of the NuveiController decisions.
// Source: odoo-old/addons/payment_nuvei/controllers/main.py:16-71 (pinned
// 67611077d3ee). HTTP routing, redirects, the Orm record and the Forbidden
// response stay with the caller; the plans below say what to do.
//
// The transaction lookup (`_search_by_reference`) is a database search and is
// an input here: `transactionReference` is the found transaction's reference,
// or null when nothing matched.

import { PAYMENT_STATUS_ROUTE } from './constants';
import { constantTimeEqual } from './python';
import { calculateSignature, verifySignature } from './signature';
import type { SignatureFailure } from './signature';

/**
 * `payment.utils.check_access_token` (odoo-old/addons/payment/utils.py:42-54):
 * both tokens must exist and be equal, compared in constant time.
 */
export function checkAccessToken(
  accessToken: string | null | undefined,
  authenticToken: string | null | undefined,
): boolean {
  if (!accessToken || !authenticToken) return false;
  return constantTimeEqual(accessToken, authenticToken);
}

export interface CheckoutReturnInput {
  /** The query-string data of the GET request. */
  readonly data: Readonly<Record<string, unknown>>;
  readonly txRef?: string | null;
  readonly errorAccessToken?: string | null;
  /** The reference of the transaction found by tx_ref/productId, or null. */
  readonly transactionReference: string | null;
  /** `generate_access_token(transactionReference)`, recomputed by the caller. */
  readonly expectedAccessToken?: string | null;
  readonly secretKey: string;
}

export type CheckoutReturnPlan =
  | { readonly action: 'redirect'; readonly location: typeof PAYMENT_STATUS_ROUTE }
  | {
      readonly action: 'forbidden';
      readonly reason: 'invalid-access-token' | SignatureFailure;
    }
  | {
      readonly action: 'record';
      readonly paymentData: Readonly<Record<string, unknown>>;
      readonly location: typeof PAYMENT_STATUS_ROUTE;
    };

/**
 * `nuvei_return_from_checkout` (controllers/main.py:20-51).
 *
 * An error/cancel return carries `error_access_token` instead of a checksum:
 * the token is checked and the recorded data is empty. A successful return
 * carries the checksum and is verified against the incoming signature before
 * the data is recorded. Both paths end on /payment/status.
 */
export function planCheckoutReturn(input: CheckoutReturnInput): CheckoutReturnPlan {
  const hasErrorToken = Boolean(input.errorAccessToken);
  const paymentData: Readonly<Record<string, unknown>> = hasErrorToken ? {} : input.data;

  if (!input.transactionReference) {
    return { action: 'redirect', location: PAYMENT_STATUS_ROUTE };
  }

  if (hasErrorToken) {
    if (!checkAccessToken(input.errorAccessToken, input.expectedAccessToken)) {
      return { action: 'forbidden', reason: 'invalid-access-token' };
    }
  } else {
    const expectedSignature = calculateSignature(paymentData, input.secretKey, true);
    const failure = verifySignature(input.data.advanceResponseChecksum, expectedSignature);
    if (failure) return { action: 'forbidden', reason: failure };
  }

  return { action: 'record', paymentData, location: PAYMENT_STATUS_ROUTE };
}

export interface WebhookInput {
  readonly data: Readonly<Record<string, unknown>>;
  /** The reference of the transaction found by the notification data, or null. */
  readonly transactionReference: string | null;
  readonly secretKey: string;
}

export type WebhookPlan =
  | { readonly action: 'acknowledge'; readonly body: 'OK' }
  | { readonly action: 'forbidden'; readonly reason: SignatureFailure }
  | {
      readonly action: 'record';
      readonly paymentData: Readonly<Record<string, unknown>>;
      readonly body: 'OK';
    };

/**
 * `nuvei_webhook` (controllers/main.py:53-71): an unknown transaction is still
 * acknowledged with "OK"; a known one is recorded only after its checksum
 * matches, otherwise the request is forbidden.
 */
export function planWebhook(input: WebhookInput): WebhookPlan {
  if (!input.transactionReference) return { action: 'acknowledge', body: 'OK' };

  const expectedSignature = calculateSignature(input.data, input.secretKey, true);
  const failure = verifySignature(input.data.advanceResponseChecksum, expectedSignature);
  if (failure) return { action: 'forbidden', reason: failure };

  return { action: 'record', paymentData: input.data, body: 'OK' };
}
