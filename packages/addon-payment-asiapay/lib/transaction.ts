// Pure port of payment_asiapay transaction and controller behavior.
//
// Source: odoo-old/addons/payment_asiapay/models/payment_transaction.py and
// controllers/main.py (Odoo 20 @ 67611077d3ee). Recordsets, ORM search,
// logging and HTTP stay in the caller: these functions decide the reference
// prefix, the rendering values, the extracted data and the payment state.

import { LANGUAGE_CODES_MAPPING, PAYMENT_METHODS_MAPPING, SUCCESS_CODE_MAPPING } from './const';
import { getLanguageCode, singularizeReferencePrefix } from './payment-utils';
import { pythonString } from './python';
import {
  calculateSignature,
  getCurrencyCode,
  getGenericPaymentMethodCode,
  type SecureHashFunction,
} from './provider';

/** `AsiaPayController._return_url` (controllers/main.py:13). */
export const ASIAPAY_RETURN_URL = '/payment/asiapay/return';
/** `AsiaPayController._webhook_url` (controllers/main.py:14). */
export const ASIAPAY_WEBHOOK_URL = '/payment/asiapay/webhook';
/** AsiaPay references are at most 35 characters (payment_transaction.py:30). */
export const ASIAPAY_REFERENCE_MAX_LENGTH = 35;

export interface AsiapayReferencePrefixInput {
  /** The custom prefix; empty or absent means "derive it". */
  readonly prefix?: string | null;
  /** `_compute_reference_prefix(separator, **kwargs)`, read by the caller. */
  readonly documentPrefix?: string | null;
  readonly separator?: string;
  /** The datetime to singularize with; defaults to now. */
  readonly now?: Date;
}

/**
 * `_compute_reference` (payment_transaction.py:18-47): when no prefix is
 * given, the document-derived prefix is used, then the prefix is singularized
 * with the datetime and cut to 35 characters. The base method's sequence
 * number search is storage-backed and stays in the caller.
 */
export function computeAsiapayReferencePrefix({
  prefix,
  documentPrefix,
  separator = '-',
  now = new Date(),
}: AsiapayReferencePrefixInput = {}): string {
  const effectivePrefix = prefix || documentPrefix || null;
  return singularizeReferencePrefix(effectivePrefix, separator, ASIAPAY_REFERENCE_MAX_LENGTH, now);
}

export interface RenderingValuesInput {
  readonly merchantId: string;
  readonly amount: number;
  readonly reference: string;
  /** The provider's single available currency, as an ISO 4217 code. */
  readonly currencyName: string;
  /** The absolute return URL (`urljoin(base_url, _return_url)`). */
  readonly returnUrl: string;
  readonly apiUrl: string;
  /** `env.context.get('lang')`; 'en_US' when unset, as in Odoo. */
  readonly lang?: string | null;
  /** `payment_method_id.code`, the generic code; null when no method. */
  readonly paymentMethodCode?: string | null;
  readonly secureHashSecret: string;
  readonly secureHashFunction: SecureHashFunction;
}

export interface RenderingValues {
  readonly api_url: string;
  readonly url_params: Readonly<Record<string, string | number | null>>;
}

/**
 * `_get_specific_rendering_values` (payment_transaction.py:49-100): the
 * AsiaPay form URL params in insertion order, with the outgoing secure hash
 * appended. The base URL join and the currency recordset are the caller's.
 */
export function getRenderingValues(input: RenderingValuesInput): RenderingValues {
  const urlParams: Record<string, string | number | null> = {
    merchantId: input.merchantId,
    amount: input.amount,
    orderRef: input.reference,
    currCode: getCurrencyCode(input.currencyName),
    mpsMode: 'SCP',
    successUrl: input.returnUrl,
    failUrl: input.returnUrl,
    cancelUrl: input.returnUrl,
    payType: 'N',
    lang: getLanguageCode(input.lang || 'en_US', LANGUAGE_CODES_MAPPING),
    payMethod: PAYMENT_METHODS_MAPPING[input.paymentMethodCode ?? ''] ?? 'ALL',
  };
  urlParams.secureHash = calculateSignature({
    data: urlParams,
    incoming: false,
    secret: input.secureHashSecret,
    hashFunction: input.secureHashFunction,
  });
  return { api_url: input.apiUrl, url_params: urlParams };
}

export type AsiapayPaymentData = Readonly<Record<string, string | number | null | undefined>>;

/**
 * `_extract_reference` (payment_transaction.py:102-106): the 'Ref' field,
 * or null when absent (Odoo's `payment_data.get('Ref')`).
 */
export function extractReference(paymentData: AsiapayPaymentData): string | null {
  const reference = paymentData.Ref;
  return reference === undefined || reference === null ? null : String(reference);
}

export interface PaymentDataUpdates {
  readonly providerReference: string | null;
  /** The generic payment method code after the reverse mapping, or null. */
  readonly paymentMethodCode: string | null;
  readonly state: 'done' | 'error';
  /** The message passed to `_set_error`; null when done. */
  readonly errorMessage: string | null;
  /** The warning Odoo logs for an unknown success code; null otherwise. */
  readonly warning: string | null;
}

/**
 * `_apply_updates` (payment_transaction.py:108-146): the provider reference,
 * the payment method code and the state from the AsiaPay data. A missing
 * success code raises like Odoo's ValidationError; the caller records the
 * transaction and logs the warning.
 */
export function applyPaymentDataUpdates(
  paymentData: AsiapayPaymentData,
  reference?: string | null,
): PaymentDataUpdates {
  const providerReference =
    paymentData.PayRef === undefined || paymentData.PayRef === null
      ? null
      : String(paymentData.PayRef);
  const rawMethod = paymentData.payMethod;
  const paymentMethodCode =
    rawMethod === undefined || rawMethod === null
      ? null
      : getGenericPaymentMethodCode(String(rawMethod));

  const successCode = paymentData.successcode;
  if (successCode === undefined || successCode === null || successCode === '') {
    throw new Error('Received data with missing success code.');
  }
  const code = String(successCode);
  const primaryResponseCode = paymentData.prc;
  const base = { providerReference, paymentMethodCode };

  if (SUCCESS_CODE_MAPPING.done.includes(code)) {
    return { ...base, state: 'done', errorMessage: null, warning: null };
  }
  if (SUCCESS_CODE_MAPPING.error.includes(code)) {
    return {
      ...base,
      state: 'error',
      errorMessage: `Success code: ${code}. Primary response code: ${pythonString(primaryResponseCode)}.`,
      warning: null,
    };
  }
  const referenceText = reference ? ` and reference ${reference}` : '';
  return {
    ...base,
    state: 'error',
    errorMessage: `Unknown success code: ${code}`,
    warning:
      `Received data with invalid success code (${code}) for transaction with primary response ` +
      `code ${pythonString(primaryResponseCode)}${referenceText}.`,
  };
}

export interface AmountData {
  readonly amount: number;
  readonly currencyCode: string;
}

/**
 * `_extract_amount_data` (payment_transaction.py:148-158): the 'Amt' field as
 * a float, with the provider's currency code. Odoo's `available_currency_ids`
 * recordset is passed as the single currency name. A missing or non-numeric
 * amount raises like Python's float().
 */
export function extractAmountData(
  paymentData: AsiapayPaymentData,
  currencyName: string,
): AmountData {
  const rawAmount = paymentData.Amt;
  if (rawAmount === undefined || rawAmount === null || rawAmount === '') {
    throw new Error('Received data with missing amount.');
  }
  const amount = typeof rawAmount === 'number' ? rawAmount : Number(rawAmount);
  if (Number.isNaN(amount)) {
    throw new Error(`Received data with invalid amount: ${String(rawAmount)}`);
  }
  return { amount, currencyCode: currencyName };
}
