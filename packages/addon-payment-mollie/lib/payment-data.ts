// Pure ports of the Mollie payment-data extraction and update decisions in
// payment_mollie/models/payment_transaction.py (pinned 20.0, 67611077d3ee).
// Writing the values back to a record stays with the caller.

import { PAYMENT_METHODS_MAPPING } from './constants';
import { extractUrlParams } from './payment-utils';

/** The parts of a Mollie payment object the addon reads. */
export interface MolliePaymentData {
  readonly id?: string;
  readonly ref?: string;
  readonly method?: string;
  readonly status?: string;
  readonly details?: {
    readonly cardLabel?: string;
    readonly cardNumber?: string;
  };
  readonly amount?: {
    readonly value?: string | number;
    readonly currency?: string;
  };
  readonly mandateId?: string;
  readonly customerId?: string;
}

export interface RenderingValues {
  readonly api_url: string;
  readonly http_method: 'get';
  readonly url_params: Record<string, string>;
}

/**
 * _get_specific_rendering_values' result (payment_transaction.py:41-47): the
 * checkout URL as the form action, a GET, and its query string as separate
 * params (Mollie may embed one when a single method is enabled).
 */
export function getRenderingValues(checkoutUrl: string): RenderingValues {
  return {
    api_url: checkoutUrl,
    http_method: 'get',
    url_params: extractUrlParams(checkoutUrl),
  };
}

/** _extract_reference (:156-160): the reference embedded in the return URL. */
export function extractReference(paymentData: MolliePaymentData): string | undefined {
  return paymentData.ref;
}

/**
 * _apply_updates' payment method resolution (:172-178): a credit card
 * payment uses the lowercased card label as the Mollie method, then the
 * generic code is looked up in the reverse of PAYMENT_METHODS_MAPPING (an
 * unknown code stays as-is).
 */
export function resolvePaymentMethodCode(
  paymentData: MolliePaymentData,
  mapping: Readonly<Record<string, string>> = PAYMENT_METHODS_MAPPING,
): string {
  let paymentMethodType = paymentData.method ?? '';
  if (paymentMethodType === 'creditcard') {
    paymentMethodType = (paymentData.details?.cardLabel ?? '').toLowerCase();
  }
  const specificToGeneric: Record<string, string> = {};
  for (const [generic, specific] of Object.entries(mapping)) {
    specificToGeneric[specific] = generic;
  }
  return specificToGeneric[paymentMethodType] ?? paymentMethodType;
}

export type TransactionState = 'pending' | 'authorized' | 'done' | 'canceled' | 'error';

export interface TransactionStatusUpdate {
  readonly state: TransactionState;
  /** The user-facing message Odoo passes to _set_canceled/_set_error. */
  readonly message?: string;
}

/**
 * _apply_updates' state mapping (:181-198): pending and open wait,
 * authorized authorizes, paid is done, expired/canceled/failed cancel with a
 * message, and anything else is an error with another message. The info log
 * for an invalid status stays with the caller.
 */
export function getTransactionStatusUpdate(
  paymentStatus: string | null | undefined,
): TransactionStatusUpdate {
  if (paymentStatus === 'pending' || paymentStatus === 'open') {
    return { state: 'pending' };
  }
  if (paymentStatus === 'authorized') {
    return { state: 'authorized' };
  }
  if (paymentStatus === 'paid') {
    return { state: 'done' };
  }
  if (paymentStatus === 'expired' || paymentStatus === 'canceled' || paymentStatus === 'failed') {
    return { state: 'canceled', message: `Cancelled payment with status: ${paymentStatus}` };
  }
  return {
    state: 'error',
    message: `Received data with invalid payment status: ${paymentStatus ?? 'None'}.`,
  };
}

/** Python float(): a numeric string, rejecting empty and non-numeric text. */
function toPythonFloat(value: string | number | null | undefined): number {
  if (typeof value === 'number') {
    return value;
  }
  if (value === null || value === undefined) {
    throw new TypeError('float() argument must be a string or a real number, not None');
  }
  const text = value.trim();
  if (text === '') {
    throw new RangeError(`could not convert string to float: '${value}'`);
  }
  const parsed = Number(text);
  if (Number.isNaN(parsed)) {
    throw new RangeError(`could not convert string to float: '${value}'`);
  }
  return parsed;
}

export interface AmountData {
  readonly amount: number;
  readonly currency_code: string | undefined;
}

/** _extract_amount_data (:200-208): the amount as a float and its currency. */
export function extractAmountData(paymentData: MolliePaymentData): AmountData {
  return {
    amount: toPythonFloat(paymentData.amount?.value),
    currency_code: paymentData.amount?.currency,
  };
}

export interface TokenValues {
  readonly provider_ref: string;
  readonly mollie_customer_id: string;
  readonly payment_details?: string;
}

/** Odoo returns {} when there is nothing to tokenize. */
export type ExtractedTokenValues = TokenValues | Record<string, never>;

/**
 * _extract_token_values (:210-228): no mandate or customer means an empty
 * dict with a warning logged by the caller; otherwise the mandate, customer
 * and the last four digits of the card number when present.
 */
export function extractTokenValues(paymentData: MolliePaymentData): ExtractedTokenValues {
  const mandateId = paymentData.mandateId;
  const customerId = paymentData.customerId;
  if (!mandateId || !customerId) {
    return {};
  }
  const tokenValues: TokenValues = {
    provider_ref: mandateId,
    mollie_customer_id: customerId,
  };
  const cardNumber = paymentData.details?.cardNumber;
  if (cardNumber) {
    return { ...tokenValues, payment_details: cardNumber.slice(-4) };
  }
  return tokenValues;
}
