// Stripe transaction data decisions.
// Source: Odoo 20 addons/payment_stripe/models/payment_transaction.py:300-466 and
// models/payment_token.py:17-48.

import { toMajorCurrencyUnits, type CurrencyRef } from './amounts';
import {
  CURRENCY_DECIMALS,
  PAYMENT_METHODS_MAPPING,
  STATUS_MAPPING,
  type StripeStatusGroup,
} from './const';

/** The transaction operations payment_stripe handles. */
export type StripeTransactionOperation =
  | 'online_direct'
  | 'online_token'
  | 'offline'
  | 'validation'
  | 'refund';

/** A Stripe payment method object, reduced to the fields the port reads. */
export interface StripePaymentMethodData {
  readonly id: string;
  readonly type: string;
  readonly card?: { readonly brand?: string | null; readonly last4?: string | null } | null;
  readonly [key: string]: unknown;
}

/** A Stripe charge object, reduced to the fields the port reads. */
export interface StripeChargeData {
  readonly payment_method_details?: Readonly<Record<string, unknown>> | null;
}

/** A Stripe {Payment,Setup}Intent object, reduced to the fields the port reads. */
export interface StripeIntentData {
  readonly id?: string;
  readonly status?: string;
  readonly customer?: string;
  readonly amount?: number;
  readonly currency?: string;
  readonly last_payment_error?: { readonly message?: string } | null;
  readonly charges?: { readonly data?: readonly StripeChargeData[] } | null;
  readonly payment_method?: StripePaymentMethodData | string | null;
}

/** A Stripe refund object, reduced to the fields the port reads. */
export interface StripeRefundData {
  readonly id?: string;
  readonly status?: string;
  readonly amount?: number;
  readonly currency?: string;
}

/** The payment data handed to `_record` by the controllers and request methods. */
export interface StripePaymentData {
  readonly reference?: string | null;
  readonly event_type?: string | null;
  readonly object_id?: string | null;
  readonly payment_method?: StripePaymentMethodData | string | null;
  readonly payment_intent?: StripeIntentData | null;
  readonly setup_intent?: StripeIntentData | null;
  readonly refund?: StripeRefundData | null;
}

/** How `_search_by_reference` finds the transaction (payment_transaction.py:300-329). */
export type TransactionLookupPlan =
  | { readonly kind: 'reference'; readonly reference: string }
  | { readonly kind: 'provider_reference'; readonly providerReference: string }
  | { readonly kind: 'none' };

/**
 * `_search_by_reference` (payment_transaction.py:300-329): by merchant reference, or by
 * provider reference (the refund id) for `charge.refund.updated` events, which carry no
 * description.
 */
export function planTransactionLookup(
  paymentData: Pick<StripePaymentData, 'reference' | 'event_type' | 'object_id'>,
): TransactionLookupPlan {
  if (paymentData.reference) return { kind: 'reference', reference: paymentData.reference };
  if (paymentData.event_type === 'charge.refund.updated' && paymentData.object_id) {
    return { kind: 'provider_reference', providerReference: paymentData.object_id };
  }
  return { kind: 'none' };
}

/** A Stripe status classified against `STATUS_MAPPING` (const.py:52-60). */
export type StripeStatusClassification = StripeStatusGroup | 'missing' | 'unknown';

/** Classify a Stripe object status into its transaction state group. */
export function classifyStripeStatus(
  status: string | null | undefined,
): StripeStatusClassification {
  if (!status) return 'missing';
  for (const group of Object.keys(STATUS_MAPPING) as StripeStatusGroup[]) {
    if (STATUS_MAPPING[group].includes(status)) return group;
  }
  return 'unknown';
}

/**
 * Resolve the Odoo payment method code from Stripe payment method data
 * (payment_transaction.py:337-345). Odoo inverts `PAYMENT_METHODS_MAPPING`; the last generic
 * code wins for duplicated Stripe codes, as with a Python dict comprehension. Card brands are
 * looked up by brand. When the provider's available codes are given, a code that matches no
 * payment method yields null, like Odoo keeping the current payment method.
 */
export function resolvePaymentMethodCode(
  paymentMethod: StripePaymentMethodData | string | null | undefined,
  availableCodes?: ReadonlySet<string>,
): string | null {
  if (!paymentMethod || typeof paymentMethod === 'string') return null;
  let type = paymentMethod.type;
  if (type === 'card') type = paymentMethod.card?.brand ?? type;
  if (!type) return null;
  let genericCode = type;
  for (const [odooCode, stripeCode] of Object.entries(PAYMENT_METHODS_MAPPING)) {
    if (stripeCode === type) genericCode = odooCode;
  }
  return availableCodes && !availableCodes.has(genericCode) ? null : genericCode;
}

/** The transaction state a Stripe status maps to. */
export type StripeStateTarget = 'pending' | 'authorized' | 'done' | 'cancel' | 'error';

/** The pure outcome of `_apply_updates` (payment_transaction.py:332-392). */
export interface TransactionUpdatePlan {
  readonly paymentMethodCode: string | null;
  readonly providerReference: string | null;
  readonly status: string | null;
  readonly statusGroup: StripeStatusClassification;
  /** null for a `draft` status, which leaves the state unchanged. */
  readonly state: StripeStateTarget | null;
  readonly errorMessage: string | null;
  readonly extraAllowedStates: readonly string[];
}

/**
 * `_apply_updates` (payment_transaction.py:332-392): resolve the payment method, the provider
 * reference and the Stripe status into the transaction state to set. Unknown statuses are
 * classified as errors, and refund errors may be applied on top of a done transaction.
 */
export function planTransactionUpdate(
  paymentData: StripePaymentData,
  operation: StripeTransactionOperation,
  availablePaymentMethodCodes?: ReadonlySet<string>,
): TransactionUpdatePlan {
  const paymentMethodCode = resolvePaymentMethodCode(
    paymentData.payment_method,
    availablePaymentMethodCodes,
  );
  const intent =
    operation === 'validation'
      ? paymentData.setup_intent
      : operation === 'refund'
        ? paymentData.refund
        : paymentData.payment_intent;
  const providerReference = intent?.id ?? null;
  const status = intent?.status ?? null;
  const statusGroup = classifyStripeStatus(status);
  let state: StripeStateTarget | null = null;
  let errorMessage: string | null = null;
  let extraAllowedStates: readonly string[] = [];
  switch (statusGroup) {
    case 'missing':
      state = 'error';
      errorMessage = 'Received data with missing intent status.';
      break;
    case 'draft':
      break;
    case 'pending':
      state = 'pending';
      break;
    case 'authorized':
      state = 'authorized';
      break;
    case 'done':
      state = 'done';
      break;
    case 'cancel':
      state = 'cancel';
      break;
    case 'error':
      state = 'error';
      if (operation !== 'refund') {
        const lastPaymentError = paymentData.payment_intent?.last_payment_error;
        errorMessage = lastPaymentError
          ? (lastPaymentError.message ?? '')
          : 'The customer left the payment page.';
      } else {
        errorMessage =
          'The refund did not go through. Please log into your Stripe Dashboard to get more' +
          ' information on that matter, and address any accounting discrepancies.';
        extraAllowedStates = ['done'];
      }
      break;
    default:
      state = 'error';
      errorMessage = `Received data with invalid intent status: ${status}.`;
  }
  return {
    paymentMethodCode,
    providerReference,
    status,
    statusGroup,
    state,
    errorMessage,
    extraAllowedStates,
  };
}

/** The amount data `_extract_amount_data` returns (payment_transaction.py:395-413). */
export interface ExtractedAmountData {
  readonly amount: number;
  readonly currencyCode: string;
  readonly precisionDigits: number | null;
}

/**
 * `_extract_amount_data` (payment_transaction.py:395-413): the refund object for refund
 * operations, the payment intent otherwise, converted to major units with Stripe's decimals.
 */
export function extractAmountData(
  paymentData: StripePaymentData,
  operation: StripeTransactionOperation,
  currency: CurrencyRef,
): ExtractedAmountData {
  const data = operation === 'refund' ? paymentData.refund : paymentData.payment_intent;
  return {
    amount: toMajorCurrencyUnits(data?.amount ?? 0, currency),
    currencyCode: (data?.currency ?? '').toUpperCase(),
    precisionDigits: CURRENCY_DECIMALS[currency.name] ?? null,
  };
}
