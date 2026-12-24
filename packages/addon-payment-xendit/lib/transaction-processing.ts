// Pure processing decisions of Xendit payment transactions.
// Source: odoo-old/addons/payment_xendit/models/payment_transaction.py (pinned 67611077d3ee).
//
// Odoo updates recordsets and sets states in these methods; here they return the decision only.

import {
  CURRENCY_DECIMALS,
  FPX_METHODS,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  XENDIT_V3_API_VERSION,
} from './const';
import type { XenditPayload } from './transaction-payloads';

/** A payment.transaction state the Xendit data can set. */
export type PaymentState = 'pending' | 'done' | 'cancel' | 'error';

export interface SyncEndpoint {
  readonly endpoint: string;
  readonly apiVersion?: string;
}

/**
 * _xendit_sync_from_provider (120-152): the endpoint to query for the current status, or
 * `null` without a provider reference. Token payments use the v3 payment request endpoint.
 */
export function getSyncEndpoint(
  operation: string,
  providerReference: string | null | undefined,
): SyncEndpoint | null {
  if (!providerReference) {
    return null;
  }
  if (operation === 'online_token') {
    return {
      endpoint: `v3/payment_requests/${providerReference}`,
      apiVersion: XENDIT_V3_API_VERSION,
    };
  }
  return { endpoint: `sessions/${providerReference}` };
}

/**
 * _extract_reference (348-358): `reference_id` for the sessions/v3 APIs, `external_id` for the
 * legacy (v2) notifications.
 */
export function extractReference(paymentData: XenditPayload): string | null {
  const reference = paymentData.reference_id || paymentData.external_id;
  return typeof reference === 'string' && reference ? reference : null;
}

/**
 * _search_by_reference (359-381): Xendit appends a random suffix to the reference of the
 * payment request created from a session, e.g. 'INV/2026/000062_GiWjPj9h9K'; strip it to retry
 * the lookup. Python `rsplit('_', 1)[0]`.
 */
export function stripReferenceSuffix(reference: string): string {
  const separatorIndex = reference.lastIndexOf('_');
  return separatorIndex === -1 ? reference : reference.slice(0, separatorIndex);
}

export interface ExtractedAmountData {
  readonly amount: number;
  readonly currencyCode: string | null;
  readonly precisionDigits?: number;
}

/** _extract_amount_data (402-418): the amount, currency and precision from the payment data. */
export function extractAmountData(paymentData: XenditPayload): ExtractedAmountData {
  // Python's `or` chain: a zero amount falls through to the next field.
  const rawAmount =
    paymentData.amount || paymentData.authorized_amount || paymentData.request_amount;
  const currencyCode = paymentData.currency;
  const code = typeof currencyCode === 'string' ? currencyCode : null;
  return {
    amount: Number(rawAmount),
    currencyCode: code,
    precisionDigits: code === null ? undefined : CURRENCY_DECIMALS[code],
  };
}

/** The provider reference to store: `payment_session_id`, `payment_request_id` or `id` (:427-434). */
export function getProviderReference(paymentData: XenditPayload): string | null {
  const reference =
    paymentData.payment_session_id || paymentData.payment_request_id || paymentData.id;
  return typeof reference === 'string' && reference ? reference : null;
}

/**
 * _apply_updates (419-466): FPX bank channels map back to FPX unless they have a dedicated
 * payment method (e.g. KFH), then the Xendit-specific code maps to the generic Odoo code that
 * `_get_pm_from_code` searches for (payment/models/payment_provider.py:1256-1273).
 */
export function resolvePaymentMethodCode(
  channelCode: string | null | undefined,
  paymentMethod: string | null | undefined,
): string {
  let code = channelCode || '';
  if (
    code &&
    FPX_METHODS.includes(code) &&
    !Object.values(PAYMENT_METHODS_MAPPING).includes(code)
  ) {
    code = 'fpx';
  }
  const specificCode = code || paymentMethod || '';
  const genericCode = Object.entries(PAYMENT_METHODS_MAPPING).find(
    ([, specific]) => specific === specificCode,
  )?.[0];
  return genericCode ?? specificCode;
}

export type PaymentErrorDecision = 'requires-authentication' | { readonly reason: string };

export interface PaymentStatusDecision {
  /** `null` when the status maps to no state change. */
  readonly state: PaymentState | null;
  readonly error?: PaymentErrorDecision;
}

/**
 * _apply_updates (419-466): map the Xendit payment status to the transaction state. An
 * unattended (offline) charge that requires 3DS authentication fails instead of staying pending
 * forever. Odoo's translated messages are the caller's to render from the returned decision.
 */
export function getPaymentStatusDecision(input: {
  readonly status?: string | null;
  readonly operation: string;
  readonly failureReason?: string | null;
  readonly failureCode?: string | null;
}): PaymentStatusDecision {
  const status = input.status ?? '';
  if (status === 'REQUIRES_ACTION' && input.operation === 'offline') {
    return { state: 'error', error: 'requires-authentication' };
  }
  if (PAYMENT_STATUS_MAPPING.pending.includes(status)) {
    return { state: 'pending' };
  }
  if (PAYMENT_STATUS_MAPPING.done.includes(status)) {
    return { state: 'done' };
  }
  if (PAYMENT_STATUS_MAPPING.cancel.includes(status)) {
    return { state: 'cancel' };
  }
  if (PAYMENT_STATUS_MAPPING.error.includes(status)) {
    return {
      state: 'error',
      error: { reason: input.failureReason || input.failureCode || '' },
    };
  }
  return { state: null };
}

/**
 * _process (382-401): `payment_token.activation` events carry no payment status nor amount and
 * are tokenized directly instead of being processed as payment data.
 */
export function isTokenActivationEvent(paymentData: XenditPayload): boolean {
  return paymentData.event === 'payment_token.activation';
}
