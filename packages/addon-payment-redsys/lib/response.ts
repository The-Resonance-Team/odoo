// Pure ports of the Redsys branches of payment.transaction response handling
// (payment_redsys/models/payment_transaction.py:152-207). Records, database
// searches and the state setters stay with the caller.

import { ERROR_CODE_MAPPING, PAYMENT_STATUS_MAPPING, genericPaymentMethodCode } from './const';
import type { CurrencyInfo } from './money';
import { toMajorCurrencyUnits } from './money';

/** The payment data decrypted from Ds_MerchantParameters, as plain values. */
export type PaymentData = Readonly<Record<string, string | number | null | undefined>>;

/**
 * `_extract_reference` (payment_transaction.py:152-157): Ds_Order, or null
 * when the caller should delegate to `super()`.
 */
export function extractReference(providerCode: string, paymentData: PaymentData): string | null {
  if (providerCode !== 'redsys') return null;
  const reference = paymentData.Ds_Order;
  return reference == null ? null : String(reference);
}

export interface AmountData {
  readonly amount: number;
  /** The name of the currency matching Ds_Currency, undefined when none does. */
  readonly currencyCode: string | undefined;
}

/**
 * `_extract_amount_data` (payment_transaction.py:183-197): the minor amount
 * converted with the transaction currency, and the currency found by numeric
 * code.
 */
export function extractAmountData(
  paymentData: PaymentData,
  transactionCurrency: CurrencyInfo,
  currencies: readonly CurrencyInfo[],
): AmountData {
  // Odoo's .get("Ds_Amount", 0) only defaults a missing key; a present null
  // reaches float() and fails.
  const rawAmount = paymentData.Ds_Amount === undefined ? 0 : paymentData.Ds_Amount;
  const minorAmount =
    typeof rawAmount === 'number' ? rawAmount : Number.parseFloat(String(rawAmount));
  if (Number.isNaN(minorAmount)) throw new TypeError(`Invalid Ds_Amount: ${rawAmount}`);
  const numericCode = paymentData.Ds_Currency;
  const currency =
    numericCode == null
      ? undefined
      : currencies.find((candidate) => candidate.isoNumeric === Number(numericCode));
  return {
    amount: toMajorCurrencyUnits(minorAmount, transactionCurrency.decimalPlaces),
    currencyCode: currency?.name,
  };
}

export interface TokenValues {
  readonly providerRef: string | null;
  readonly paymentDetails: string;
}

/** `_extract_token_values` (payment_transaction.py:199-207). */
export function extractTokenValues(paymentData: PaymentData): TokenValues {
  const identifier = paymentData.Ds_Merchant_Identifier;
  const cardNumber = paymentData.Ds_Card_Number;
  return {
    providerRef: identifier == null ? null : String(identifier),
    paymentDetails: cardNumber == null ? '' : String(cardNumber).slice(-4),
  };
}

export type TransactionState = 'done' | 'cancel' | 'error';

export interface UpdatesDecision {
  /** Generic method code from Ds_Card_Brand; undefined keeps the current method. */
  readonly paymentMethodCode: string | undefined;
  readonly state: TransactionState;
  /** Set when state is 'error'. */
  readonly errorMessage: string | undefined;
  /** Ds_Response matched no known status, so Odoo logs a warning. */
  readonly unknownStatus: boolean;
}

/** `_apply_updates` (payment_transaction.py:159-181) as a state decision. */
export function applyUpdatesDecision(paymentData: PaymentData): UpdatesDecision {
  const brand = paymentData.Ds_Card_Brand;
  const paymentMethodCode = genericPaymentMethodCode(brand == null ? undefined : String(brand));
  if (paymentData.Ds_Response == null) throw new TypeError('Ds_Response is missing.');
  const statusCode = String(paymentData.Ds_Response);
  if (PAYMENT_STATUS_MAPPING.done.has(statusCode)) {
    return { paymentMethodCode, state: 'done', errorMessage: undefined, unknownStatus: false };
  }
  if (PAYMENT_STATUS_MAPPING.cancel.has(statusCode)) {
    return { paymentMethodCode, state: 'cancel', errorMessage: undefined, unknownStatus: false };
  }
  if (PAYMENT_STATUS_MAPPING.error.has(statusCode)) {
    return {
      paymentMethodCode,
      state: 'error',
      errorMessage: ERROR_CODE_MAPPING[statusCode],
      unknownStatus: false,
    };
  }
  return {
    paymentMethodCode,
    state: 'error',
    errorMessage: `Unknown status code: ${statusCode}`,
    unknownStatus: true,
  };
}
