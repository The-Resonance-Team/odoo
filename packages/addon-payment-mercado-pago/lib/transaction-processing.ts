// Pure port of payment_mercado_pago's payment data processing
// (payment_transaction.py:205-332, Odoo 20 @ 67611077d3ee). Recording,
// setting the transaction state, API calls and the token recordset stay with
// the caller; these functions return the plan or the values Odoo derives.

import {
  CURRENCY_DECIMALS,
  ERROR_MESSAGE_MAPPING,
  PAYMENT_METHODS_MAPPING,
  TRANSACTION_STATUS_MAPPING,
  type TransactionState,
} from './const';
import { toFloat, toInt } from './values';

export interface PaymentData {
  readonly id?: unknown;
  readonly payment_type_id?: string | null;
  readonly payment_method_id?: string | null;
  readonly status?: string | number | null;
  readonly status_detail?: string | null;
  readonly external_reference?: unknown;
  readonly additional_info?: {
    readonly items?: readonly { readonly unit_price?: unknown }[];
  } | null;
  readonly transaction_amount?: unknown;
  readonly currency_id?: string | null;
  readonly token?: string | null;
  readonly payer?: { readonly email?: string | null } | null;
  readonly issuer_id?: string | number | null;
}

/** _mercado_pago_get_error_msg (:322-332): the message for a status detail. */
export function errorMessage(statusDetail: string | null | undefined): string {
  const mapped = statusDetail == null ? undefined : ERROR_MESSAGE_MAPPING[statusDetail];
  return mapped ?? ERROR_MESSAGE_MAPPING.cc_rejected_other_reason;
}

/**
 * The mapping loop of _apply_updates (:226-230): a Mercado Pago payment type
 * code becomes its generic code, first mapping wins.
 */
export function mapPaymentMethodType(paymentMethodType: string): string {
  for (const [odooCode, mercadoPagoCodes] of Object.entries(PAYMENT_METHODS_MAPPING)) {
    if (mercadoPagoCodes.split(',').some((code) => paymentMethodType === code)) {
      return odooCode;
    }
  }
  return paymentMethodType;
}

/**
 * _apply_updates (:226-238): the payment method code looked up afterwards.
 * Card payments carry the brand in payment_method_id; others use the mapped
 * type. Null means Odoo would keep the current payment method.
 */
export function paymentMethodCode(paymentData: PaymentData): string | null {
  const paymentMethodType = mapPaymentMethodType(paymentData.payment_type_id ?? '');
  return paymentMethodType === 'card' ? (paymentData.payment_method_id ?? null) : paymentMethodType;
}

export interface ApplyUpdatesPlan {
  /** The value Odoo assigns to provider_reference. */
  readonly providerReference?: unknown;
  /** The code to resolve against the provider's payment methods. */
  readonly paymentMethodCode?: string | null;
  readonly state?: TransactionState;
  readonly errorMessage?: string;
}

function matches(mapping: readonly string[], status: unknown): boolean {
  return typeof status === 'string' && mapping.includes(status);
}

/**
 * _apply_updates (:212-268): the reference, payment method and state changes,
 * in Odoo's order. A missing id stops before anything else; a missing or
 * unsupported status still keeps the reference and method changes and ends in
 * the error state.
 */
export function planApplyUpdates(paymentData: PaymentData): ApplyUpdatesPlan {
  if (!paymentData.id) {
    return { errorMessage: 'Received data with missing payment id.' };
  }
  const common = {
    providerReference: paymentData.id,
    paymentMethodCode: paymentMethodCode(paymentData),
  };
  const status = paymentData.status;
  if (!status) {
    return { ...common, errorMessage: 'Received data with missing status.' };
  }
  if (matches(TRANSACTION_STATUS_MAPPING.pending, status)) {
    return { ...common, state: 'pending' };
  }
  if (matches(TRANSACTION_STATUS_MAPPING.done, status)) {
    return { ...common, state: 'done' };
  }
  if (matches(TRANSACTION_STATUS_MAPPING.canceled, status)) {
    return { ...common, state: 'canceled' };
  }
  if (matches(TRANSACTION_STATUS_MAPPING.error, status)) {
    return { ...common, state: 'error', errorMessage: errorMessage(paymentData.status_detail) };
  }
  return {
    ...common,
    state: 'error',
    errorMessage: `Received data with invalid status: ${String(status)}.`,
  };
}

export interface AmountData {
  readonly amount: number;
  readonly currency_code: string | null;
  readonly precision_digits: number | null;
}

/**
 * _extract_amount_data (:270-284): the amount from the items for online
 * redirect/direct, from transaction_amount otherwise, with the currency and
 * Mercado Pago's precision when the currency has a decimal override.
 */
export function extractAmountData(paymentData: PaymentData, operation: string): AmountData {
  let amount: unknown;
  if (operation === 'online_redirect' || operation === 'online_direct') {
    const firstItem = (paymentData.additional_info?.items ?? [{}])[0];
    amount = firstItem?.unit_price;
  } else {
    amount = paymentData.transaction_amount;
  }
  const currencyCode = paymentData.currency_id ?? null;
  return {
    amount: toFloat(amount),
    currency_code: currencyCode,
    precision_digits: currencyCode === null ? null : (CURRENCY_DECIMALS[currencyCode] ?? null),
  };
}

/** _extract_reference (:205-210): the reference carried by the payment data. */
export function extractReference(paymentData: PaymentData): unknown {
  return paymentData.external_reference;
}

/** _extract_token_values (:291-292): whether the payment data carries a token. */
export function needsTokenCreation(paymentData: PaymentData): boolean {
  return Boolean(paymentData.token);
}

/** _extract_token_values (:295): the customer email used for the API calls. */
export function customerEmail(paymentData: PaymentData): string {
  const email = paymentData.payer?.email;
  if (email == null) throw new Error('the payment data has no payer email');
  return email;
}

/**
 * _extract_token_values (:297-302): the id of the first customer found by the
 * search, or null when a customer must be created.
 */
export function customerIdFromSearch(searchResponse: {
  readonly results?: readonly { readonly id?: unknown }[];
}): unknown {
  return searchResponse.results?.[0]?.id ?? null;
}

export interface CardCreationPayload {
  readonly token: string;
  readonly issuer_id: number;
  readonly payment_method_id: string;
}

/** _extract_token_values (:305-309): the payload that stores the card. */
export function cardCreationPayload(paymentData: PaymentData): CardCreationPayload {
  if (!paymentData.token) throw new Error('the payment data has no token');
  if (paymentData.payment_method_id == null) {
    throw new Error('the payment data has no payment method id');
  }
  return {
    token: paymentData.token,
    issuer_id: toInt(paymentData.issuer_id),
    payment_method_id: paymentData.payment_method_id,
  };
}

export interface TokenValues {
  readonly mercado_pago_customer_id: string;
  readonly payment_details: string;
  readonly provider_ref: string;
}

/** _extract_token_values (:316-320): the values written on the payment token. */
export function tokenValues(
  customerId: string,
  cardResponse: { readonly id: string; readonly last_four_digits: string },
): TokenValues {
  return {
    mercado_pago_customer_id: customerId,
    payment_details: cardResponse.last_four_digits,
    provider_ref: cardResponse.id,
  };
}
