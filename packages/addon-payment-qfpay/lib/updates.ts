// QFPay payment data handling.
// Source: addons/payment_qfpay/models/payment_transaction.py:110-205 and
// addons/payment/models/payment_provider.py:1256-1273 (Odoo 20 @
// 67611077d3ee).

import { PAYMENT_METHODS_MAPPING, PAYMENT_STATUS_MAPPING, type PaymentStatus } from './const';
import { toMajorUnits } from './currency';

/** The QFPay fields the transaction methods read. */
export interface QfpayPaymentData {
  readonly out_trade_no: string;
  readonly txamt: string;
  readonly txcurrcd: string;
  readonly pay_type: string;
  readonly syssn: string;
  readonly respcd: string;
  readonly errmsg?: string;
  readonly resperr?: string;
}

/** `_extract_reference` (payment_transaction.py:144-150): out_trade_no. */
export function extractReference(paymentData: Pick<QfpayPaymentData, 'out_trade_no'>): string {
  return paymentData.out_trade_no;
}

/**
 * `_extract_amount_data` (payment_transaction.py:193-205): txamt from minor
 * units at the currency's decimals, plus txcurrcd.
 */
export function extractAmountData(
  paymentData: Pick<QfpayPaymentData, 'txamt' | 'txcurrcd'>,
  decimalPlaces: number,
): { readonly amount: number; readonly currency_code: string } {
  return {
    amount: toMajorUnits(Number(paymentData.txamt), decimalPlaces),
    currency_code: paymentData.txcurrcd,
  };
}

/**
 * `_qfpay_query_transaction_data` (payment_transaction.py:111-128): the first
 * entry of the query result, or null when there is none.
 */
export function pickTransactionData(
  result: { readonly data?: readonly unknown[] } | null | undefined,
): unknown | null {
  return result?.data?.[0] ?? null;
}

/**
 * `_get_pm_from_code` (payment_provider.py:1256-1273) inverse mapping: the
 * generic code for a provider-specific one, or the input code if unmapped.
 * The payment method record lookup stays in the caller.
 */
export function genericPaymentMethodCode(
  specificCode: string,
  mapping: Readonly<Record<string, string>> = PAYMENT_METHODS_MAPPING,
): string {
  let genericCode = specificCode;
  for (const [generic, specific] of Object.entries(mapping)) {
    if (specific === specificCode) {
      genericCode = generic; // last match wins, like the inverted dict
    }
  }
  return genericCode;
}

/** Which mapping bucket a QFPay response code belongs to. */
export function paymentStatusForCode(responseCode: string): PaymentStatus | 'unknown' {
  for (const [status, codes] of Object.entries(PAYMENT_STATUS_MAPPING)) {
    if (codes.includes(responseCode)) {
      return status as PaymentStatus;
    }
  }
  return 'unknown';
}

/** The transaction changes `_apply_updates` (payment_transaction.py:152-191) computes. */
export interface TransactionUpdate {
  readonly providerReference: string;
  /**
   * Generic code the QFPay pay_type maps to. The caller resolves it against
   * the provider's payment methods and keeps the current method when none
   * matches, as Odoo does.
   */
  readonly paymentMethodCode: string;
  readonly state: PaymentStatus;
  readonly errorMessage?: string;
}

/**
 * `_apply_updates` (payment_transaction.py:152-191): provider reference,
 * payment method and target state; unknown codes become an error, as in Odoo.
 */
export function applyUpdates(paymentData: QfpayPaymentData): TransactionUpdate {
  const providerReference = paymentData.syssn;
  const paymentMethodCode = genericPaymentMethodCode(paymentData.pay_type);
  const status = paymentStatusForCode(paymentData.respcd);
  if (status === 'error') {
    const message = paymentData.errmsg || paymentData.resperr || '';
    return {
      providerReference,
      paymentMethodCode,
      state: 'error',
      errorMessage:
        `An error occurred during the processing of your payment (code ${paymentData.respcd}: ` +
        `${message}). Please try again.`,
    };
  }
  if (status === 'unknown') {
    return {
      providerReference,
      paymentMethodCode,
      state: 'error',
      errorMessage: `Unknown status code: ${paymentData.respcd}`,
    };
  }
  return { providerReference, paymentMethodCode, state: status };
}
