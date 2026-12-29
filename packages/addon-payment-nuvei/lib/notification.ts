// Pure port of the notification handling in `payment.transaction`.
// Source: odoo-old/addons/payment_nuvei/models/payment_transaction.py:102-170
// (pinned 67611077d3ee). `_set_pending/_set_done/_set_error/_set_canceled`,
// `_record` and the payment.method lookup stay with the caller; the functions
// below return the decision and the message Odoo would set.

import { INTEGER_METHODS, PAYMENT_METHODS_MAPPING, PAYMENT_STATUS_MAPPING } from './constants';

/** The message of `_set_canceled` when the payment data is empty (line 114). */
export const CANCELED_MESSAGE = 'The customer left the payment page.';

/** The message of `_set_error` when neither Status nor ppp_status is present (lines 130-131). */
export const MISSING_STATE_MESSAGE = 'Received data with missing payment state.';

export type PaymentStateOutcome =
  | { readonly state: 'cancel'; readonly stateMessage: string }
  | { readonly state: 'pending'; readonly stateMessage: null }
  | { readonly state: 'done'; readonly stateMessage: null }
  | { readonly state: 'error'; readonly stateMessage: string };

export interface InterpretedPaymentData {
  /** null when Odoo leaves the field untouched (the empty-data early return). */
  readonly providerReference: string | null;
  /** The generic code to resolve against the provider's methods, or null. */
  readonly paymentMethodCode: string | null;
  readonly outcome: PaymentStateOutcome;
}

function stringOrNull(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function statusIn(group: readonly string[], status: string): boolean {
  return group.some((candidate) => candidate === status);
}

/**
 * The reverse lookup of `payment.provider._get_pm_from_code`
 * (odoo-old/addons/payment/models/payment_provider.py:1256-1273): a
 * Nuvei-specific code becomes the generic Odoo code. An unmapped code is
 * returned as-is; the caller resolves it to a record and keeps the current
 * method when none matches.
 */
export function mapPaymentMethodCode(
  specificCode: string | null | undefined,
  mapping: Readonly<Record<string, string>> = PAYMENT_METHODS_MAPPING,
): string | null {
  if (!specificCode) return null;
  for (const [genericCode, providerCode] of Object.entries(mapping)) {
    if (providerCode === specificCode) return genericCode;
  }
  return specificCode;
}

/**
 * `_apply_updates` (payment_transaction.py:108-154) for a Nuvei transaction.
 *
 * Returns null for another provider, where Odoo calls `super()`; that base
 * processing stays with the caller. The state-mapping classification is lines
 * 128-154.
 */
export function interpretPaymentData(
  providerCode: string,
  paymentData: Readonly<Record<string, unknown>> | null | undefined,
): InterpretedPaymentData | null {
  if (providerCode !== 'nuvei') return null;

  if (!paymentData || Object.keys(paymentData).length === 0) {
    return {
      providerReference: null,
      paymentMethodCode: null,
      outcome: { state: 'cancel', stateMessage: CANCELED_MESSAGE },
    };
  }

  const providerReference = stringOrNull(paymentData.TransactionID);
  const paymentMethodCode = mapPaymentMethodCode(stringOrNull(paymentData.payment_method));

  const rawStatus = paymentData.Status || paymentData.ppp_status;
  if (!rawStatus) {
    return {
      providerReference,
      paymentMethodCode,
      outcome: { state: 'error', stateMessage: MISSING_STATE_MESSAGE },
    };
  }

  const status = String(rawStatus).toLowerCase();
  if (statusIn(PAYMENT_STATUS_MAPPING.pending, status)) {
    return {
      providerReference,
      paymentMethodCode,
      outcome: { state: 'pending', stateMessage: null },
    };
  }
  if (statusIn(PAYMENT_STATUS_MAPPING.done, status)) {
    return { providerReference, paymentMethodCode, outcome: { state: 'done', stateMessage: null } };
  }
  if (statusIn(PAYMENT_STATUS_MAPPING.error, status)) {
    const failureReason = paymentData.Reason || paymentData.message;
    return {
      providerReference,
      paymentMethodCode,
      outcome: {
        state: 'error',
        stateMessage: `Reason: ${failureReason ?? 'None'}`,
      },
    };
  }

  const statusDescription = paymentData.Reason;
  return {
    providerReference,
    paymentMethodCode,
    outcome: {
      state: 'error',
      stateMessage:
        `Received invalid transaction status ${status} and reason '` +
        `${statusDescription ?? 'None'}'.`,
    },
  };
}

/**
 * `_extract_reference` (payment_transaction.py:102-106): Nuvei sends the
 * reference as `productId`; another provider gets `fallbackReference`, which
 * the caller takes from `super()`.
 */
export function extractReference(
  providerCode: string,
  paymentData: Readonly<Record<string, unknown>>,
  fallbackReference: string | null = null,
): string | null {
  if (providerCode !== 'nuvei') return fallbackReference;
  return stringOrNull(paymentData.productId);
}

export interface AmountData {
  readonly amount: number;
  readonly currencyCode: string | null;
  readonly precisionDigits: number;
}

/** Python `float()` for the strings Nuvei sends; it raises where Python raises. */
function pythonFloat(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const text = value.trim();
    const parsed = Number(text);
    if (text === '' || Number.isNaN(parsed)) {
      throw new Error(`could not convert string to float: '${value}'`);
    }
    return parsed;
  }
  const typeName = value === null || value === undefined ? 'NoneType' : typeof value;
  throw new Error(`float() argument must be a string or a real number, not '${typeName}'`);
}

/**
 * `_extract_amount_data` (payment_transaction.py:156-170): the amount and
 * currency Nuvei reports, with the precision the method requires. Returns null
 * for another provider, where Odoo's base returns an empty dict (validation is
 * skipped).
 */
export function extractAmountData(
  providerCode: string,
  paymentData: Readonly<Record<string, unknown>>,
  paymentMethodCode: string,
  currencyDecimalPlaces: number,
): AmountData | null {
  if (providerCode !== 'nuvei') return null;
  return {
    amount: pythonFloat(paymentData.totalAmount),
    currencyCode: stringOrNull(paymentData.currency),
    precisionDigits: INTEGER_METHODS.includes(paymentMethodCode) ? 0 : currencyDecimalPlaces,
  };
}
