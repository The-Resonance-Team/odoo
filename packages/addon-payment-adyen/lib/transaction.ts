// Pure port of the `payment.transaction` Adyen decisions.
// Source: odoo-old/addons/payment_adyen/models/payment_transaction.py:19-455.
// Recordsets, API transport, state writes and translated messages stay with
// the caller; this module returns plain values and a decision plan.

import { CURRENCY_DECIMALS, PAYMENT_METHODS_MAPPING, getResultState } from './constants';
import {
  type AdyenCurrency,
  getAdyenCurrencyDecimals,
  toMajorCurrencyUnits,
  toMinorCurrencyUnits,
} from './currency';
import type { AdyenPaymentData, AmountData } from './types';

/** `_get_specific_processing_values` (:19-42), minus the access token.
 *
 * The access token is an HMAC over the transaction values with a database
 * secret; it is not a pure value and stays with the caller.
 */
export interface SpecificProcessingValues {
  readonly converted_amount: number;
}

export function getSpecificProcessingValues(
  amount: number,
  currency: AdyenCurrency,
): SpecificProcessingValues {
  return {
    converted_amount: toMinorCurrencyUnits(amount, getAdyenCurrencyDecimals(currency)),
  };
}

export interface ExtractedAmountData {
  readonly amount: number;
  readonly currencyCode: string | null;
  readonly precisionDigits: number | undefined;
}

/** `_extract_amount_data` (:418-434). The caller resolves the currency. */
export function extractAmountData(
  amountData: AmountData | null | undefined,
  currency: AdyenCurrency,
): ExtractedAmountData {
  const data = amountData ?? {};
  return {
    // Odoo would fail on a null value; the port treats it as 0.
    amount: toMajorCurrencyUnits(data.value ?? 0, getAdyenCurrencyDecimals(currency)),
    currencyCode: data.currency ?? null,
    precisionDigits: CURRENCY_DECIMALS[currency.name],
  };
}

export interface ExtractedTokenValues {
  readonly providerRef: string;
  readonly paymentDetails: string | null;
  readonly adyenShopperReference: string;
}

/** `_extract_token_values` (:436-455); `{}` when there is no recurring token. */
export function extractTokenValues(paymentData: {
  readonly additionalData?: Record<string, string> | null;
}): ExtractedTokenValues | Record<string, never> {
  const additionalData = paymentData.additionalData;
  if (additionalData == null) throw new Error("KeyError: 'additionalData'");
  const detailReference = additionalData['recurring.recurringDetailReference'];
  if (detailReference === undefined) return {};
  const shopperReference = additionalData['recurring.shopperReference'];
  if (shopperReference === undefined) throw new Error("KeyError: 'recurring.shopperReference'");
  return {
    providerRef: detailReference,
    paymentDetails: additionalData['cardSummary'] ?? null,
    adyenShopperReference: shopperReference,
  };
}

/** Odoo payment method code -> Adyen code (`_get_pm_from_code` mapping). */
export function mapPaymentMethodCode(paymentMethodCode: string): string {
  return PAYMENT_METHODS_MAPPING[paymentMethodCode] ?? paymentMethodCode;
}

export type TransactionState = 'pending' | 'done' | 'authorized' | 'cancel' | 'error';

/** What `_apply_updates` decides, without applying it. */
export interface UpdatesPlan {
  readonly providerReference?: string;
  readonly paymentMethodCode?: string;
  readonly mappedPaymentMethodCode?: string;
  readonly state?: TransactionState;
  readonly errorMessage?: string;
  readonly warning?: string;
  readonly logMessageOnLinkedDocuments?: string;
}

export interface UpdatesInput {
  readonly paymentData: AdyenPaymentData;
  readonly reference: string;
  readonly captureManually: boolean;
  readonly hasSourceTransaction: boolean;
}

function getPaymentMethodCode(
  paymentMethod: AdyenPaymentData['paymentMethod'],
): string | undefined {
  if (paymentMethod == null) return undefined;
  if (typeof paymentMethod === 'string') return paymentMethod;
  const type = paymentMethod.type;
  if (type === undefined) throw new Error("KeyError: 'type'");
  if (type === 'scheme') {
    const brand = paymentMethod.brand;
    if (brand === undefined) throw new Error("KeyError: 'brand'");
    return brand;
  }
  return type;
}

/** `_apply_updates` (:312-416) as a plan the caller applies. */
export function planUpdates(input: UpdatesInput): UpdatesPlan {
  const { paymentData, reference } = input;
  const plan: {
    -readonly [K in keyof UpdatesPlan]: UpdatesPlan[K];
  } = {};
  // No event code means a direct payment response shaped like AUTHORISATION.
  const eventCode = paymentData.eventCode ?? 'AUTHORISATION';

  // CAPTURE/CANCELLATION pspReferences differ from the original transaction's.
  if (
    paymentData.pspReference != null &&
    (eventCode === 'AUTHORISATION' || eventCode === 'REFUND')
  ) {
    plan.providerReference = paymentData.pspReference;
  }

  const paymentMethodCode = getPaymentMethodCode(paymentData.paymentMethod);
  if (paymentMethodCode != null) {
    plan.paymentMethodCode = paymentMethodCode;
    plan.mappedPaymentMethodCode = mapPaymentMethodCode(paymentMethodCode);
  }

  const paymentState = paymentData.resultCode;
  if (!paymentState) return plan;
  const refusalReason = paymentData.refusalReason || paymentData.reason;
  const resultState = getResultState(paymentState);

  if (resultState === 'pending') {
    plan.state = 'pending';
  } else if (resultState === 'done') {
    if (!input.captureManually) plan.state = 'done';
    else plan.state = eventCode === 'AUTHORISATION' ? 'authorized' : 'done';
  } else if (resultState === 'cancel') {
    plan.state = 'cancel';
  } else if (resultState === 'error') {
    if (eventCode === 'AUTHORISATION' || eventCode === 'REFUND') {
      plan.warning = `The transaction ${reference} underwent an error. reason: ${refusalReason ?? ''}.`;
      plan.state = 'error';
      plan.errorMessage = '';
    } else if (eventCode === 'CANCELLATION') {
      plan.warning = `The void of the transaction ${reference} failed. reason: ${refusalReason ?? ''}.`;
      if (input.hasSourceTransaction) {
        plan.state = 'error';
        plan.errorMessage = `The void of the transaction ${reference} failed.`;
      } else {
        plan.logMessageOnLinkedDocuments = `The void of the transaction ${reference} failed.`;
      }
    } else {
      plan.warning = `The capture of the transaction ${reference} failed. reason: ${refusalReason ?? ''}.`;
      if (input.hasSourceTransaction) {
        plan.state = 'error';
        plan.errorMessage = `The capture of the transaction ${reference} failed.`;
      } else {
        plan.logMessageOnLinkedDocuments = `The capture of the transaction ${reference} failed.`;
      }
    }
  } else if (resultState === 'refused') {
    plan.warning = `the transaction ${reference} was refused. reason: ${refusalReason ?? ''}`;
    plan.state = 'error';
    plan.errorMessage = 'Your payment was refused. Please try again.';
  } else {
    plan.warning = `received data for transaction ${reference} with invalid payment state: ${paymentState}`;
    plan.state = 'error';
    plan.errorMessage = `Adyen: Received data with invalid payment state: ${paymentState}`;
  }
  return plan;
}
