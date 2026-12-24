// Pure ports of the payment.transaction decisions of payment_toss_payments.
// Source: odoo-old/addons/payment_toss_payments/models/payment_transaction.py
//   _compute_reference                            :20-41
//   _get_specific_processing_values               :43-68
//   _extract_reference                            :70-76
//   _apply_updates                                :78-102
//   _extract_amount_data                          :104-112
// The record, its state writes and the token helpers of the payment addon
// stay with the caller.

import {
  PAYMENT_FAILURE_RETURN_ROUTE,
  PAYMENT_STATUS_MAPPING,
  PAYMENT_SUCCESS_RETURN_ROUTE,
  PROVIDER_CODE,
  SUPPORTED_CURRENCY,
} from './const';
import { TossPaymentsError } from './errors';
import { pythonText } from './python-values';
import { urljoin } from './url';

/**
 * `_compute_reference` (:20-41): Toss Payments references may only contain
 * alphanumerics, '-' and '_', so the prefix is replaced by the payment addon's
 * singularized prefix (default `tx-{datetime}`) instead of a document-derived
 * one. `singularizePrefix` is `payment_utils.singularize_reference_prefix`
 * supplied by the caller; other providers keep the given prefix untouched.
 */
export function resolveReferencePrefix(
  providerCode: string,
  prefix: string | null,
  singularizePrefix: () => string,
): string | null {
  if (providerCode === PROVIDER_CODE) {
    return singularizePrefix();
  }
  return prefix;
}

/** The transaction values `_get_specific_processing_values` reads (:54-68). */
export interface TossProcessingInput {
  readonly reference: string;
  readonly partnerName: string | null;
  readonly partnerEmail: string | null;
  readonly partnerPhone: string | null;
  /** `provider_id.get_base_url()`. */
  readonly baseUrl: string;
  /** `payment_utils.generate_access_token(reference)`, supplied by the caller. */
  readonly generateAccessToken: (reference: string) => string;
}

/** The provider-specific processing values handed to the payment form. */
export interface TossProcessingValues {
  readonly order_name: string;
  readonly partner_name: string;
  readonly partner_email: string;
  readonly partner_phone: string | null;
  readonly success_url: string;
  readonly fail_url: string;
}

/**
 * `_get_specific_processing_values` (:43-68): the order and partner values plus
 * the success/failure return URLs, each carrying an access token of the
 * reference. Odoo calls `generate_access_token` once per URL.
 */
export function getSpecificProcessingValues(input: TossProcessingInput): TossProcessingValues {
  return {
    order_name: input.reference,
    partner_name: input.partnerName || '',
    partner_email: input.partnerEmail || '',
    partner_phone: input.partnerPhone,
    success_url: urljoin(
      input.baseUrl,
      `${PAYMENT_SUCCESS_RETURN_ROUTE}?access_token=${input.generateAccessToken(input.reference)}`,
    ),
    fail_url: urljoin(
      input.baseUrl,
      `${PAYMENT_FAILURE_RETURN_ROUTE}?access_token=${input.generateAccessToken(input.reference)}`,
    ),
  };
}

/**
 * `_extract_reference` (:70-76): the transaction reference is Toss Payments'
 * `orderId`. Odoo indexes the key and raises when it is missing; the port
 * returns null instead.
 */
export function extractReference(paymentData: { readonly orderId?: string | null }): string | null {
  return paymentData.orderId ?? null;
}

/** The payment data fields `_apply_updates` reads (:84-102). */
export interface TossPaymentData {
  readonly paymentKey: string;
  readonly secret?: string | null;
  readonly status?: string | null;
}

/** What `_apply_updates` would set on the transaction. */
export interface PaymentUpdatesPlan {
  /** `provider_reference` (:84). */
  readonly providerReference: string;
  /** `toss_payments_payment_secret` (:87). */
  readonly paymentSecret: string | null;
  /** The state transition to apply. */
  readonly state: 'done' | 'canceled' | 'keep' | 'error';
  /** Odoo's message for the error state, before translation (:102). */
  readonly errorMessage: string | null;
}

/**
 * `_apply_updates` (:78-102): always store the provider reference and the
 * payment secret, then map the Toss Payments status to a transaction state.
 * READY and IN_PROGRESS keep the state; CANCELED and PARTIAL_CANCELED keep it
 * only when the transaction is already done (manual dashboard refunds).
 * Anything else is an error.
 */
export function planPaymentUpdates(
  paymentData: TossPaymentData,
  currentState: string,
): PaymentUpdatesPlan {
  const base = {
    providerReference: paymentData.paymentKey,
    paymentSecret: paymentData.secret ?? null,
  };
  const status = paymentData.status;
  if (status === PAYMENT_STATUS_MAPPING.done) {
    return { ...base, state: 'done', errorMessage: null };
  }
  if (status === PAYMENT_STATUS_MAPPING.canceled) {
    return { ...base, state: 'canceled', errorMessage: null };
  }
  if (status === 'READY' || status === 'IN_PROGRESS') {
    return { ...base, state: 'keep', errorMessage: null };
  }
  if ((status === 'CANCELED' || status === 'PARTIAL_CANCELED') && currentState === 'done') {
    return { ...base, state: 'keep', errorMessage: null };
  }
  return {
    ...base,
    state: 'error',
    errorMessage: `Received data with invalid payment status: ${pythonText(status)}`,
  };
}

/** The amount data `_extract_amount_data` returns (:109-112). */
export interface TossAmountData {
  readonly amount: number;
  readonly currencyCode: string;
}

/** Python's float() literal forms for a numeric string. */
const FLOAT_LITERAL = /^[+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|inf(?:inity)?|nan)$/i;

/**
 * `float(value)` for the values JSON can carry: numbers pass through, numeric
 * strings parse like Python's float(). null, booleans, objects and non-numeric
 * strings raise TossPaymentsError where Python raises TypeError or
 * ValueError.
 */
function toPythonFloat(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string' && FLOAT_LITERAL.test(value.trim())) {
    return Number(value);
  }
  throw new TossPaymentsError('invalid-amount', `could not convert ${pythonText(value)} to float`);
}

/**
 * `_extract_amount_data` (:104-112): the amount as a float of
 * `totalAmount`, with the supported currency. Odoo would crash on a missing
 * `totalAmount`; the port raises TossPaymentsError.
 */
export function extractAmountData(paymentData: { readonly totalAmount?: unknown }): TossAmountData {
  return {
    amount: toPythonFloat(paymentData.totalAmount),
    currencyCode: SUPPORTED_CURRENCY,
  };
}
