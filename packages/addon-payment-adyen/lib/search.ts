// Pure port of the Adyen reference search decisions.
// Source: odoo-old/addons/payment_adyen/models/payment_transaction.py:203-310.
// The ORM searches, record creation and error writes stay with the caller:
// classify the notification, run the searches, then resolve the snapshots.

import { type AdyenCurrency, toMajorCurrencyUnits } from './currency';
import type { AdyenPaymentData } from './types';

export type ReferenceSearchKind = 'missing-reference' | 'authorisation' | 'child' | 'refund';

/** The event code branch `_search_by_reference` takes (:214-283). */
export interface ReferenceSearchClassification {
  readonly kind: ReferenceSearchKind;
  readonly eventCode: string;
  readonly reference: string | null;
  readonly providerReference?: string;
  readonly sourceReference?: string;
  readonly amountValue?: number;
  readonly currencyCode?: string;
}

/** Read the notification. `AUTHORISATION` is the fallback for server-to-server data. */
export function classifyReferenceSearch(
  paymentData: AdyenPaymentData,
): ReferenceSearchClassification {
  const reference = paymentData.merchantReference ?? null;
  const eventCode = paymentData.eventCode ?? 'AUTHORISATION';
  const common = {
    eventCode,
    reference,
    providerReference: paymentData.pspReference ?? undefined,
    sourceReference: paymentData.originalReference ?? undefined,
    amountValue: paymentData.amount?.value ?? undefined,
    currencyCode: paymentData.amount?.currency ?? undefined,
  };
  if (!reference) return { kind: 'missing-reference', eventCode, reference };
  if (eventCode === 'AUTHORISATION') return { kind: 'authorisation', ...common };
  if (eventCode === 'CANCELLATION' || eventCode === 'CAPTURE' || eventCode === 'CAPTURE_FAILED') {
    return { kind: 'child', ...common };
  }
  // Everything else is handled as a refund, as in the source.
  return { kind: 'refund', ...common };
}

export interface TransactionSnapshot {
  readonly amount: number;
  readonly reference: string;
}

/** The transactions the caller found for the references in the classification. */
export interface SearchSnapshots {
  readonly transaction?: TransactionSnapshot | null;
  readonly sourceTransaction?: TransactionSnapshot | null;
}

export type SearchDecision =
  | { readonly action: 'missing-reference' }
  | { readonly action: 'use-transaction' }
  | {
      readonly action: 'create-child';
      readonly isRefund: boolean;
      readonly amountMismatch?: { readonly errorMessage: string };
    }
  | { readonly action: 'ignore' };

function getNotificationAmount(
  classification: ReferenceSearchClassification,
  currency: AdyenCurrency,
): number {
  if (classification.amountValue === undefined) {
    throw new Error('Missing notification amount value');
  }
  // Odoo passes CURRENCY_DECIMALS.get(self.currency_id.name) where `self` is
  // the empty model recordset, so the Adyen override is never applied here;
  // the caller supplies the currency's resolved ISO decimals.
  return toMajorCurrencyUnits(classification.amountValue, currency.decimalPlaces);
}

/** The rest of `_search_by_reference` (:230-283) after the searches ran. */
export function resolveReferenceSearch(
  classification: ReferenceSearchClassification,
  snapshots: SearchSnapshots,
  currency: AdyenCurrency,
): SearchDecision {
  if (classification.kind === 'missing-reference') return { action: 'missing-reference' };
  if (classification.kind === 'authorisation') {
    return snapshots.transaction ? { action: 'use-transaction' } : { action: 'ignore' };
  }
  if (classification.kind === 'refund') {
    if (snapshots.transaction) return { action: 'use-transaction' };
    // The refund was initiated from Adyen: create it from the source transaction.
    return snapshots.sourceTransaction
      ? { action: 'create-child', isRefund: true }
      : { action: 'ignore' };
  }

  // CANCELLATION, CAPTURE or CAPTURE_FAILED.
  if (!snapshots.sourceTransaction) return { action: 'ignore' };
  const transaction = snapshots.transaction;
  const convertedNotificationAmount = getNotificationAmount(classification, currency);
  if (transaction && transaction.amount !== convertedNotificationAmount) {
    // Another capture Odoo did not know about changed the voided amount.
    return {
      action: 'create-child',
      isRefund: false,
      amountMismatch: {
        errorMessage: `The amount processed by Adyen for the transaction ${transaction.reference} is different than the one requested. Another transaction is created with the correct amount.`,
      },
    };
  }
  if (!transaction) return { action: 'create-child', isRefund: false };
  return { action: 'use-transaction' };
}

export interface ChildTransactionValues {
  readonly amount: number;
  readonly isRefund: boolean;
  readonly providerReference: string;
}

/** `_adyen_create_child_tx` (:286-310) values, or null when data is missing. */
export function buildChildTransactionValues(
  paymentData: AdyenPaymentData,
  currency: AdyenCurrency,
  isRefund = false,
): ChildTransactionValues | null {
  const providerReference = paymentData.pspReference;
  const amount = paymentData.amount?.value;
  if (!providerReference || amount == null) return null;
  return {
    amount: toMajorCurrencyUnits(amount, currency.decimalPlaces),
    isRefund,
    providerReference,
  };
}
