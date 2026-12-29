// Notification handling of Odoo 20 `payment_worldline`.
// Source: odoo-old/addons/payment_worldline/models/payment_transaction.py
// (pinned 67611077d3ee): _extract_reference, _apply_updates,
// _extract_amount_data, _worldline_extract_payment_method_data and
// _extract_token_values. The transaction record and its setters stay with
// the caller; these functions return the decision as plain values.

import { PAYMENT_METHODS_MAPPING, PAYMENT_STATUS_MAPPING, PROVIDER_CODE } from './const';
import { toMajorCurrencyUnits } from './currency';

export type JsonObject = { readonly [key: string]: unknown };

function asObject(value: unknown): JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asScalar(value: unknown): string | number | null {
  return typeof value === 'string' || typeof value === 'number' ? value : null;
}

// Python's str.rsplit(separator, 1)[0].
function rsplitFirst(value: string, separator: string): string {
  const index = value.lastIndexOf(separator);
  return index === -1 ? value : value.slice(0, index);
}

/** `_extract_reference`: the merchant reference, or null for other providers. */
export function extractReference(providerCode: string, paymentData: JsonObject): string | null {
  if (providerCode !== PROVIDER_CODE) return null;
  // In case of failed payment, paymentResult could be given as a separate key.
  const paymentResult = asObject(paymentData.paymentResult ?? paymentData);
  const paymentOutput = asObject(asObject(paymentResult.payment).paymentOutput);
  return asString(asObject(paymentOutput.references).merchantReference) ?? '';
}

/** `_worldline_extract_payment_method_data`: the card output, else redirect. */
export function extractPaymentMethodData(paymentData: JsonObject): JsonObject {
  const paymentOutput = asObject(paymentData.paymentOutput);
  if ('cardPaymentMethodSpecificOutput' in paymentOutput) {
    return asObject(paymentOutput.cardPaymentMethodSpecificOutput);
  }
  return asObject(paymentOutput.redirectPaymentMethodSpecificOutput);
}

/**
 * The mapping lookup of `payment.provider._get_pm_from_code`: the generic code
 * matching a Worldline product id. An unknown code is returned unchanged, as
 * Odoo does before filtering the provider's payment methods.
 */
export function mapPaymentMethodCode(
  specificCode: string | number | null,
  mapping: Readonly<Record<string, number>> = PAYMENT_METHODS_MAPPING,
): string | number | null {
  if (specificCode === null) return null;
  let genericCode: string | number = specificCode;
  for (const [generic, code] of Object.entries(mapping)) {
    if (code === specificCode) genericCode = generic;
  }
  return genericCode;
}

export interface AmountData {
  readonly amount: number;
  readonly currencyCode: string | null;
}

export interface AmountDataInput {
  readonly providerCode: string;
  readonly paymentData: JsonObject;
  readonly decimalPlaces: number;
}

/** `_extract_amount_data`: the notified amount in major units, or null. */
export function extractAmountData(input: AmountDataInput): AmountData | null {
  if (input.providerCode !== PROVIDER_CODE) return null;
  const paymentResult = asObject(input.paymentData.paymentResult ?? input.paymentData);
  const amountOfMoney = asObject(asObject(paymentResult.payment).paymentOutput).amountOfMoney;
  const amountOfMoneyObject = asObject(amountOfMoney);
  return {
    amount: toMajorCurrencyUnits(
      typeof amountOfMoneyObject.amount === 'number' ? amountOfMoneyObject.amount : 0,
      input.decimalPlaces,
    ),
    currencyCode: asString(amountOfMoneyObject.currencyCode),
  };
}

export interface TokenValues {
  readonly paymentDetails: string;
  readonly providerRef: string;
}

export interface TokenValuesInput {
  readonly providerCode: string;
  readonly paymentData: JsonObject;
}

/** `_extract_token_values`: the token to create, or null when there is none. */
export function extractTokenValues(input: TokenValuesInput): TokenValues | null {
  if (input.providerCode !== PROVIDER_CODE) return null;
  const payment = asObject(input.paymentData.payment);
  const paymentMethodData = extractPaymentMethodData(payment);
  if (!('token' in paymentMethodData)) return null;
  const cardNumber = asString(asObject(paymentMethodData.card).cardNumber) ?? '';
  // Padded with *; Odoo keeps the last four code points.
  const paymentDetails = [...cardNumber].slice(-4).join('');
  return { paymentDetails, providerRef: String(paymentMethodData.token) };
}

export type TransactionState = 'pending' | 'done' | 'cancel' | 'error';

export interface ApplyUpdatesInput {
  readonly providerCode: string;
  readonly paymentData: JsonObject;
  readonly operation: string;
}

export interface PaymentUpdate {
  readonly providerReference: string;
  readonly paymentProductId: string | number | null;
  /** The generic payment method code for `paymentProductId`, if mapped. */
  readonly paymentMethodCode: string | number | null;
  readonly hasTokenData: boolean;
  readonly status: string | null;
  readonly state: TransactionState;
  readonly stateMessage: string;
  readonly errorCode: string | null;
}

const PENDING_STATUSES: readonly string[] = PAYMENT_STATUS_MAPPING.pending;
const DONE_STATUSES: readonly string[] = PAYMENT_STATUS_MAPPING.done;
const CANCEL_STATUSES: readonly string[] = PAYMENT_STATUS_MAPPING.cancel;
const DECLINED_STATUSES: readonly string[] = PAYMENT_STATUS_MAPPING.declined;

function firstErrorCode(payment: JsonObject): string | null {
  const errors = asObject(payment.statusOutput).errors;
  if (!Array.isArray(errors) || errors.length === 0) return null;
  const code = asObject(errors[0]).errorCode;
  return code === undefined || code === null ? null : String(code);
}

// Odoo interpolates the error code into a translated message with Python's
// %-formatting, where a missing code reads "None".
function formatErrorCode(errorCode: string | null): string {
  return errorCode ?? 'None';
}

/**
 * `_apply_updates`: the transaction fields and state Odoo derives from the
 * Worldline payment data. Returns null for other providers (super()).
 */
export function applyPaymentUpdates(input: ApplyUpdatesInput): PaymentUpdate | null {
  if (input.providerCode !== PROVIDER_CODE) return null;

  // In case of failed payment, paymentResult could be given as a separate key.
  const paymentResult = asObject(input.paymentData.paymentResult ?? input.paymentData);
  const payment = asObject(paymentResult.payment);

  const providerReference = rsplitFirst(asString(payment.id) ?? '', '_');
  const paymentMethodData = extractPaymentMethodData(payment);
  const paymentProductId = asScalar(paymentMethodData.paymentProductId);
  const paymentMethodCode = mapPaymentMethodCode(paymentProductId);
  const hasTokenData = 'token' in paymentMethodData;
  const status = asString(payment.status);
  const errorCode = firstErrorCode(payment);

  let state: TransactionState;
  let stateMessage = '';
  if (!status) {
    state = 'error';
    stateMessage = 'Received data with missing payment state.';
  } else if (PENDING_STATUSES.includes(status)) {
    if (
      status === 'AUTHORIZATION_REQUESTED' &&
      (input.operation === 'online_token' || input.operation === 'offline')
    ) {
      state = 'error';
      stateMessage = status;
    } else if (
      input.operation === 'validation' &&
      (status === 'PENDING_CAPTURE' || status === 'CAPTURE_REQUESTED') &&
      hasTokenData
    ) {
      state = 'done';
    } else {
      state = 'pending';
    }
  } else if (DONE_STATUSES.includes(status)) {
    state = 'done';
  } else if (CANCEL_STATUSES.includes(status)) {
    state = 'cancel';
    stateMessage = `Transaction cancelled with error code ${formatErrorCode(errorCode)}.`;
  } else if (DECLINED_STATUSES.includes(status)) {
    state = 'error';
    stateMessage = `Transaction declined with error code ${formatErrorCode(errorCode)}.`;
  } else {
    // Classify an unsupported payment status as the `error` transaction state.
    state = 'error';
    stateMessage = `Received invalid transaction status ${status} with error code ${formatErrorCode(errorCode)}.`;
  }

  return {
    providerReference,
    paymentProductId,
    paymentMethodCode,
    hasTokenData,
    status,
    state,
    stateMessage,
    errorCode,
  };
}
