// Transaction decisions of Odoo 20 payment_aps
// (models/payment_transaction.py).

import { PAYMENT_STATUS_MAPPING, PROVIDER_CODE } from './const';
import { toMajorCurrencyUnits, toMinorCurrencyUnits } from './money';
import { singularizeReferencePrefix } from './reference';
import { apiUrl } from './provider';
import { calculateSignature } from './signature';

/** Raw payment data as the APS POST sends it: string values, absent keys. */
export type PaymentData = Readonly<Record<string, string | undefined>>;

export const MISSING_STATUS_MESSAGE = 'Received data with missing payment state.';

/**
 * `_compute_reference` (payment_transaction.py:18-38): APS discards any custom
 * prefix and uses the singularized default. Another provider keeps its prefix
 * (Odoo's `super()` computes the rest).
 */
export function referencePrefix(
  providerCode: string,
  prefix: string | null,
  now: Date,
): string | null {
  if (providerCode !== PROVIDER_CODE) return prefix;
  return singularizeReferencePrefix(now);
}

/** `self.partner_lang[:2]` (payment_transaction.py:61). */
export function languageCode(partnerLang: string): string {
  return partnerLang.slice(0, 2);
}

/**
 * The code lookup half of the payment-method update
 * (payment_transaction.py:87-89): APS options are upper case, method codes
 * lower case. Resolving the method record stays in the caller.
 */
export function paymentMethodCode(paymentOption: string): string {
  return paymentOption.toLowerCase();
}

export type TransactionStatus = 'missing' | 'pending' | 'done' | 'unsupported';

/** Status classification of `_apply_updates` (payment_transaction.py:92-99). */
export function transactionStatus(status: string | null | undefined): TransactionStatus {
  if (!status) return 'missing';
  if ((PAYMENT_STATUS_MAPPING.pending as readonly string[]).includes(status)) return 'pending';
  if ((PAYMENT_STATUS_MAPPING.done as readonly string[]).includes(status)) return 'done';
  return 'unsupported';
}

/**
 * The error message of an unsupported status (payment_transaction.py:100-112).
 * A missing reason renders as Python's `None`, as `%(reason)s` does.
 */
export function invalidStatusMessage(status: string, reason: string | null | undefined): string {
  const reasonText = reason === null || reason === undefined ? 'None' : reason;
  return `Received invalid transaction status ${status} and reason '${reasonText}'.`;
}

export interface ApplyUpdatesPlan {
  readonly providerReference: string | null;
  readonly paymentMethodCode: string;
  readonly status: TransactionStatus;
  readonly errorMessage: string | null;
}

/**
 * The decisions of `_apply_updates` (payment_transaction.py:78-112) without
 * the writes: provider reference, method code, state and error message. The
 * `_set_pending` / `_set_done` / `_set_error` calls stay in the caller.
 */
export function applyUpdatesPlan(paymentData: PaymentData): ApplyUpdatesPlan {
  const status = paymentData.status;
  const decision = transactionStatus(status);
  let errorMessage: string | null = null;
  if (decision === 'missing') {
    errorMessage = MISSING_STATUS_MESSAGE;
  } else if (decision === 'unsupported') {
    errorMessage = invalidStatusMessage(status as string, paymentData.response_message);
  }
  return {
    providerReference: paymentData.fort_id ?? null,
    paymentMethodCode: paymentMethodCode(paymentData.payment_option ?? ''),
    status: decision,
    errorMessage,
  };
}

/**
 * `_extract_reference` (payment_transaction.py:71-76): the APS reference is
 * `merchant_reference`; null for another provider (Odoo's `super()`).
 */
export function extractReference(providerCode: string, paymentData: PaymentData): string | null {
  if (providerCode !== PROVIDER_CODE) return null;
  return paymentData.merchant_reference ?? null;
}

export interface AmountData {
  readonly amount: number;
  readonly currencyCode: string | null;
}

/**
 * `_extract_amount_data` (payment_transaction.py:114-121): the amount is in
 * minor units in the data and is converted to major units.
 */
export function extractAmountData(paymentData: PaymentData, decimalNumber: number): AmountData {
  return {
    amount: toMajorCurrencyUnits(pythonFloat(paymentData.amount), decimalNumber),
    currencyCode: paymentData.currency ?? null,
  };
}

// float(value): an absent value defaults to 0; unparsable text raises like
// Python's ValueError (the message is ours, not Odoo's).
function pythonFloat(value: string | undefined): number {
  if (value === undefined) return 0;
  const trimmed = value.trim();
  if (trimmed === '') throw new Error(`could not convert string to float: '${value}'`);
  const parsed = Number(trimmed);
  if (Number.isNaN(parsed)) throw new Error(`could not convert string to float: '${value}'`);
  return parsed;
}

export interface RedirectCurrency {
  readonly name: string;
  readonly decimals: number;
}

export interface RedirectInput {
  readonly amount: number;
  readonly currency: RedirectCurrency;
  readonly accessCode: string;
  readonly merchantIdentifier: string;
  readonly reference: string;
  readonly partnerLang: string;
  readonly customerEmail: string;
  readonly paymentMethodCode: string;
  readonly returnUrl: string;
  readonly isLive: boolean;
  readonly shaRequest: string;
}

export interface RedirectUrlParams {
  readonly command: 'PURCHASE';
  readonly access_code: string;
  readonly merchant_identifier: string;
  readonly merchant_reference: string;
  readonly amount: string;
  readonly currency: string;
  readonly language: string;
  readonly customer_email: string;
  readonly payment_option: string;
  readonly return_url: string;
  readonly signature: string;
}

export interface RedirectValues {
  readonly apiUrl: string;
  readonly urlParams: RedirectUrlParams;
}

/**
 * `_get_specific_rendering_values` (payment_transaction.py:40-69): the
 * redirect URL parameters in Odoo's insertion order, signed with the request
 * phrase. The base URL join (`odoo.tools.urls.urljoin`) is the caller's.
 */
export function buildRedirectParams(input: RedirectInput): RedirectValues {
  const urlParams = {
    command: 'PURCHASE',
    access_code: input.accessCode,
    merchant_identifier: input.merchantIdentifier,
    merchant_reference: input.reference,
    amount: String(toMinorCurrencyUnits(input.amount, input.currency.decimals)),
    currency: input.currency.name,
    language: languageCode(input.partnerLang),
    customer_email: input.customerEmail,
    payment_option: input.paymentMethodCode.toUpperCase(),
    return_url: input.returnUrl,
  } as const;
  return {
    apiUrl: apiUrl(input.isLive),
    urlParams: { ...urlParams, signature: calculateSignature(urlParams, input.shaRequest) },
  };
}
