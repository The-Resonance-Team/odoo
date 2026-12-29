import { toMinorAmount, toRefundMinorAmount } from './amount';
import { SUMUP_API_URL } from './constants';
import { SumupRequest, post, get } from './sumup';

export function buildCheckoutStatusRequest(input: {
  readonly merchantCode: string;
  readonly terminalId: string;
  readonly apiKey: string;
  readonly checkoutId: string;
}): SumupRequest {
  return get(
    `${SUMUP_API_URL}/v0.1/merchants/${input.merchantCode}/readers/${input.terminalId}/checkout/${input.checkoutId}`,
    input.apiKey,
  );
}

/** URL for the transaction-lookup GET (client_transaction_id query param). */
export function buildResolveTransactionUrl(input: {
  readonly merchantCode: string;
  readonly clientTransactionId: string;
}): string {
  const query = `client_transaction_id=${encodeURIComponent(input.clientTransactionId)}`;
  return `${SUMUP_API_URL}/v2.1/merchants/${input.merchantCode}/transactions?${query}`;
}

export function buildResolveTransactionRequest(input: {
  readonly merchantCode: string;
  readonly apiKey: string;
  readonly clientTransactionId: string;
}): SumupRequest {
  return get(buildResolveTransactionUrl(input), input.apiKey);
}

/**
 * Resolve the SumUp transaction id from a transactions lookup response.
 * Odoo returns response.json().get("id") or False on a missing id / request
 * error (the request error is the caller's concern).
 */
export function readResolvedTransactionId(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const id = (body as Record<string, unknown>).id;
  return typeof id === 'string' && id ? id : null;
}

export interface PayRequestInput {
  readonly merchantCode: string;
  readonly terminalId: string;
  readonly apiKey: string;
  readonly amount: number;
  readonly currencyName: string;
  readonly minorUnit: number;
  readonly returnUrl: string;
}

/** Checkout request sent to the reader. Amount is converted to minor units. */
export function buildPayRequest(input: PayRequestInput): SumupRequest {
  return post(
    `${SUMUP_API_URL}/v0.1/merchants/${input.merchantCode}/readers/${input.terminalId}/checkout`,
    input.apiKey,
    {
      total_amount: {
        currency: input.currencyName,
        minor_unit: input.minorUnit,
        value: toMinorAmount(input.amount, input.minorUnit),
      },
      return_url: input.returnUrl,
    },
  );
}

export interface RefundGuardInput {
  readonly originalPaymentFound: boolean;
  readonly resolvedTransactionId: string | null;
}

export type RefundGuardResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'not-sumup-payment' | 'transaction-not-found' };

/**
 * Odoo refuses a refund when no original pos.payment exists for the
 * client_transaction_id with provider sumup, or when the SumUp transaction id
 * cannot be resolved.
 */
export function checkRefundGuard(input: RefundGuardInput): RefundGuardResult {
  if (!input.originalPaymentFound) {
    return { ok: false, reason: 'not-sumup-payment' };
  }
  if (!input.resolvedTransactionId) {
    return { ok: false, reason: 'transaction-not-found' };
  }
  return { ok: true };
}

export function buildRefundRequest(input: {
  readonly merchantCode: string;
  readonly apiKey: string;
  readonly transactionId: string;
  readonly amount: number;
  readonly minorUnit: number;
}): SumupRequest {
  return post(
    `${SUMUP_API_URL}/v1.0/merchants/${input.merchantCode}/payments/${input.transactionId}/refunds`,
    input.apiKey,
    { amount: toRefundMinorAmount(input.amount, input.minorUnit) },
  );
}

export function buildCancelRequest(input: {
  readonly merchantCode: string;
  readonly terminalId: string;
  readonly apiKey: string;
  readonly returnUrl: string;
}): SumupRequest {
  return post(
    `${SUMUP_API_URL}/v0.1/merchants/${input.merchantCode}/readers/${input.terminalId}/terminate`,
    input.apiKey,
    { return_url: input.returnUrl },
  );
}

/**
 * Build the signed notification return_url. Odoo computes a hash_sign token
 * over scope "pos_sumup" with payload {payment_method_id: id} and a 1 hour
 * expiration, then appends it as the 'token' query parameter. The caller
 * supplies the base URL and the computed token.
 */
export function buildNotificationUrl(input: {
  readonly baseUrl: string;
  readonly token: string;
}): string {
  const query = `token=${encodeURIComponent(input.token)}`;
  return `${input.baseUrl.replace(/\/$/, '')}/pos_sumup/notification?${query}`;
}

/** Payload signed into the notification token. */
export function buildNotificationTokenPayload(paymentMethodId: number): {
  payment_method_id: number;
} {
  return { payment_method_id: paymentMethodId };
}
