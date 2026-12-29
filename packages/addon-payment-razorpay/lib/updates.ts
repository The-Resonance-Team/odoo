// Pure decisions of payment_razorpay's transaction updates: reference search,
// refund transaction values, the _apply_updates plan and the amount/token
// extraction.
// Source: addons/payment_razorpay/models/payment_transaction.py:299-487
// (Odoo 20 @ 67611077d3ee). Database searches and writes, API fetches and
// _set_* side effects stay with the caller; a plan lists them in Odoo order.
import { PAYMENT_METHODS_MAPPING, paymentStatusGroup } from './const';
import { toMajorCurrencyUnits } from './currency';

/** The Razorpay entity data the addon reads, as plain values. */
export interface RazorpayPaymentData {
  readonly id?: string;
  readonly description?: string;
  readonly notes?: Readonly<Record<string, unknown>> | null;
  readonly status?: string | null;
  readonly method?: string | null;
  readonly card?: { readonly network?: string | null; readonly last4?: string | null } | null;
  readonly token_id?: string | null;
  readonly customer_id?: string | null;
  readonly vpa?: string | null;
  readonly amount?: number;
  readonly currency?: string;
  readonly entity_type?: string;
  readonly payment_id?: string;
  readonly razorpay_payment_id?: string;
  readonly [key: string]: unknown;
}

// Python's %s for the values that reach a message: None, True, False.
function odooStr(value: unknown): string {
  if (value === null || value === undefined) return 'None';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  return String(value);
}

// `_get_pm_from_code` inverts a generic-to-specific mapping: Razorpay's
// 'wallet' is Odoo's 'wallets_india'.
function genericPaymentMethodCode(providerCode: string): string {
  for (const [generic, specific] of Object.entries(PAYMENT_METHODS_MAPPING)) {
    if (specific === providerCode) return generic;
  }
  return providerCode;
}

function notesReference(notes: RazorpayPaymentData['notes']): unknown {
  return notes && typeof notes === 'object' && !Array.isArray(notes)
    ? (notes as Readonly<Record<string, unknown>>).reference
    : undefined;
}

export type SearchByReferencePlan =
  | { readonly kind: 'delegate' }
  | { readonly kind: 'payment'; readonly reference: string }
  | { readonly kind: 'refund'; readonly reference: string }
  | { readonly kind: 'refundSource'; readonly paymentId: string }
  | { readonly kind: 'none'; readonly reason: 'missingReference' };

/**
 * `_search_by_reference` (payment_transaction.py:299-339): which transaction
 * Odoo would search for, or that a refund tx must be created from the source
 * payment. A refund with an unknown source does nothing, like Odoo.
 */
export function searchByReferencePlan(input: {
  readonly providerCode: string;
  readonly paymentData: RazorpayPaymentData;
}): SearchByReferencePlan {
  if (input.providerCode !== 'razorpay') return { kind: 'delegate' };
  const entityType = input.paymentData.entity_type ?? 'payment';
  if (entityType === 'payment') {
    const reference = input.paymentData.description;
    if (!reference) return { kind: 'none', reason: 'missingReference' };
    return { kind: 'payment', reference };
  }
  const reference = notesReference(input.paymentData.notes);
  if (typeof reference === 'string' && reference) return { kind: 'refund', reference };
  const paymentId = input.paymentData.payment_id;
  if (paymentId === undefined) {
    throw new Error('Razorpay refund data is missing payment_id');
  }
  return { kind: 'refundSource', paymentId };
}

export interface RefundTransactionValues {
  readonly amount: number;
  readonly isRefund: true;
  readonly providerReference: string;
}

/**
 * `_razorpay_create_refund_tx_from_payment_data` (payment_transaction.py:
 * 341-361): the child transaction values, or the ValidationError for
 * incomplete data.
 */
export function refundTransactionValues(input: {
  readonly paymentData: RazorpayPaymentData;
  readonly decimalPlaces: number;
}): RefundTransactionValues {
  const providerReference = input.paymentData.id;
  const amountToRefund = input.paymentData.amount;
  if (!providerReference || !amountToRefund) {
    throw new Error('Received incomplete refund data.');
  }
  return {
    amount: toMajorCurrencyUnits(amountToRefund, input.decimalPlaces),
    isRefund: true,
    providerReference,
  };
}

export type TransactionUpdate =
  | { readonly type: 'fetchEntity'; readonly paymentId: string }
  | { readonly type: 'forbidden' }
  | { readonly type: 'setProviderReference'; readonly value: string }
  | { readonly type: 'setPaymentMethod'; readonly code: string }
  | { readonly type: 'setTokenize' }
  | { readonly type: 'setPending' }
  | { readonly type: 'setAuthorized' }
  | { readonly type: 'setDone' }
  | { readonly type: 'setError'; readonly message: string };

export interface ApplyUpdatesInput {
  readonly providerCode: string;
  readonly paymentData: RazorpayPaymentData;
  readonly state: string;
  readonly hasToken: boolean;
  readonly sourceTransactionReference: string | null;
  readonly reference: string;
  readonly captureManually: boolean;
  readonly allowTokenization: boolean;
  /** The provider's payment method codes, for `_get_pm_from_code`. */
  readonly paymentMethodCodes: readonly string[];
}

/**
 * `_apply_updates` (payment_transaction.py:363-445) as an ordered plan. Null
 * means delegate to the base provider. `fetchEntity` means the data is
 * incomplete: fetch the entity, then call this again with the full data.
 */
export function applyUpdatesPlan(input: ApplyUpdatesInput): readonly TransactionUpdate[] | null {
  if (input.providerCode !== 'razorpay') return null;
  const entityData = input.paymentData;
  if (!('id' in entityData)) {
    if (entityData.razorpay_payment_id === undefined) {
      throw new Error('Payment data is missing razorpay_payment_id');
    }
    return [{ type: 'fetchEntity', paymentId: entityData.razorpay_payment_id }];
  }

  const reference = notesReference(entityData.notes);
  const txReference = input.sourceTransactionReference || input.reference;
  if (entityData.entity_type !== 'refund' && reference !== txReference) {
    return [{ type: 'forbidden' }];
  }

  if (!entityData.id) {
    return [{ type: 'setError', message: 'Received data with missing entity id.' }];
  }

  const updates: TransactionUpdate[] = [];
  const allowedToModify = input.state !== 'done' && input.state !== 'authorized';
  if (allowedToModify) {
    updates.push({ type: 'setProviderReference', value: entityData.id });
  }

  let paymentMethodType = entityData.method ?? '';
  if (paymentMethodType === 'card') {
    paymentMethodType = (entityData.card?.network ?? '').toLowerCase();
  }
  const genericCode = genericPaymentMethodCode(paymentMethodType);
  if (allowedToModify && input.paymentMethodCodes.includes(genericCode)) {
    updates.push({ type: 'setPaymentMethod', code: genericCode });
  }

  const entityStatus = entityData.status;
  if (!entityStatus) {
    updates.push({ type: 'setError', message: 'Received data with missing status.' });
  }
  const group = paymentStatusGroup(entityStatus);
  if (group === 'pending') {
    updates.push({ type: 'setPending' });
  } else if (group === 'authorized') {
    if (input.captureManually) updates.push({ type: 'setAuthorized' });
  } else if (group === 'done') {
    if (!input.hasToken && entityData.token_id && input.allowTokenization) {
      updates.push({ type: 'setTokenize' });
    }
    updates.push({ type: 'setDone' });
  } else if (group === 'error') {
    updates.push({ type: 'setError', message: '' });
  } else {
    updates.push({
      type: 'setError',
      message: `Razorpay: Received data with invalid status: ${odooStr(entityStatus)}`,
    });
  }
  return updates;
}

/**
 * `_extract_amount_data` (payment_transaction.py:447-457): null when the
 * redirect data lacks an amount or currency, else the major-unit amount and
 * the currency code.
 */
export function extractAmountData(
  paymentData: RazorpayPaymentData,
  decimalPlaces: number,
): { readonly amount: number; readonly currency_code: string } | null {
  if (!('amount' in paymentData) || !('currency' in paymentData)) return null;
  return {
    amount: toMajorCurrencyUnits(paymentData.amount as number, decimalPlaces),
    currency_code: paymentData.currency as string,
  };
}

export interface TokenValues {
  readonly payment_details: string | null;
  readonly provider_ref: string;
}

/**
 * `_extract_token_values` (payment_transaction.py:459-500): {} when a token
 * already exists, tokenization is not allowed or the data has no token id.
 * Note that JS {} is truthy where Python {} is falsy: use hasTokenValues.
 */
export function extractTokenValues(input: {
  readonly paymentData: RazorpayPaymentData;
  readonly hasToken: boolean;
  readonly allowTokenization: boolean;
  readonly paymentMethodCode: string | null;
}): TokenValues | Record<string, never> {
  const tokenId = input.paymentData.token_id;
  if (input.hasToken || !input.allowTokenization || !tokenId) return {};
  const paymentMethodCode = input.paymentMethodCode;
  let details: string | null;
  if (paymentMethodCode === 'card') {
    details = input.paymentData.card?.last4 ?? null;
  } else if (paymentMethodCode === 'upi') {
    const vpa = input.paymentData.vpa;
    if (vpa === undefined || vpa === null) {
      throw new Error("Razorpay UPI token data is missing 'vpa'");
    }
    // Python: temp_vpa[temp_vpa.find("@") - 1:]; slice matches for -2, -1, 0, ...
    details = vpa.slice(vpa.indexOf('@') - 1);
  } else {
    details = paymentMethodCode;
  }
  const customerId = input.paymentData.customer_id;
  if (customerId === undefined) {
    throw new Error('Razorpay token data is missing customer_id');
  }
  return {
    payment_details: details,
    provider_ref: `${customerId},${tokenId}`,
  };
}

/** Whether extractTokenValues returned values rather than Odoo's {}. */
export function hasTokenValues(values: TokenValues | Record<string, never>): values is TokenValues {
  return 'provider_ref' in values;
}
