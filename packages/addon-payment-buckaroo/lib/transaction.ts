// Pure ports of the payment_buckaroo payment.transaction decisions
// (models/payment_transaction.py, pinned Odoo 20 commit 67611077d3ee).
// Record writes, ORM lookups and post-processing stay with the caller.

import {
  PAYMENT_METHODS_MAPPING,
  PROVIDER_CODE,
  RETURN_URL,
  STATUS_CODES_MAPPING,
  type BuckarooStatus,
} from './const';
import { getApiUrl } from './provider';
import { pythonFloat, pythonInt } from './python';
import { generateDigitalSign } from './signing';

/** A Buckaroo status code resolved to a state bucket; unknown codes keep their own name. */
export type BuckarooTransactionState = BuckarooStatus | 'unknown';

/** The provider values the redirect form needs. */
export interface RenderingValuesInput {
  providerCode: string;
  isLive: boolean;
  websiteKey: string;
  secretKey: string;
  amount: number;
  currencyName: string;
  reference: string;
  baseUrl: string;
  partnerLang?: string | null;
}

/** The provider-specific redirect values (api_url and the signed url_params). */
export interface RenderingValues {
  apiUrl: string;
  urlParams: Record<string, string | number>;
}

/** The amount and currency extracted from a Buckaroo notification. */
export interface AmountData {
  amount: number;
  currencyCode: string | null;
}

/** The plan for applying one Buckaroo notification to a transaction. */
export type ApplyUpdatesPlan =
  | { kind: 'missing-transaction-keys'; errorMessage: string }
  | {
      kind: 'update';
      providerReference: string;
      paymentMethodCode: string | null;
      statusCode: number;
      state: BuckarooTransactionState;
      errorMessage: string | null;
    };

/** Odoo's message when the notification has no transaction keys (payment_transaction.py:63). */
export const MISSING_TRANSACTION_KEYS_MESSAGE = 'Received data with missing transaction keys';

/** The generic code for a provider-specific Buckaroo code, or the code itself. */
const BUCKAROO_TO_GENERIC_METHODS: ReadonlyMap<string, string> = new Map(
  Object.entries(PAYMENT_METHODS_MAPPING).map(([generic, specific]) => [specific, generic]),
);

/**
 * Port of the code half of `_get_pm_from_code` (payment/models/payment_provider.py:1256-1273)
 * for PAYMENT_METHODS_MAPPING: reverse the mapping, falling back to the given code.
 */
export function resolvePaymentMethodCode(buckarooCode: string): string {
  return BUCKAROO_TO_GENERIC_METHODS.get(buckarooCode) ?? buckarooCode;
}

/** Port of `partner_lang.replace("_", "-")` (payment_transaction.py:40-41). */
export function cultureFromLang(partnerLang: string | null | undefined): string | null {
  return partnerLang ? partnerLang.replaceAll('_', '-') : null;
}

/**
 * Port of `_get_specific_rendering_values` (payment_transaction.py:16-45).
 * Returns null for another provider, meaning "keep the super() result".
 */
export function getSpecificRenderingValues(input: RenderingValuesInput): RenderingValues | null {
  if (input.providerCode !== PROVIDER_CODE) {
    return null;
  }
  const returnUrl = new URL(RETURN_URL, input.baseUrl).toString();
  const urlParams: Record<string, string | number> = {
    Brq_websitekey: input.websiteKey,
    Brq_amount: input.amount,
    Brq_currency: input.currencyName,
    Brq_invoicenumber: input.reference,
    // All four URL keys are included because they are part of the signature.
    Brq_return: returnUrl,
    Brq_returncancel: returnUrl,
    Brq_returnerror: returnUrl,
    Brq_returnreject: returnUrl,
  };
  const culture = cultureFromLang(input.partnerLang);
  if (culture) {
    urlParams.Brq_culture = culture;
  }
  urlParams.Brq_signature = generateDigitalSign(urlParams, input.secretKey, false);
  return { apiUrl: getApiUrl(input.isLive), urlParams };
}

/**
 * Port of `_extract_reference` (payment_transaction.py:48-52) for Buckaroo.
 * Non-Buckaroo delegation stays with the caller by checking the provider code.
 */
export function extractReference(paymentData: Readonly<Record<string, unknown>>): string | null {
  const reference = paymentData.brq_invoicenumber;
  return reference === null || reference === undefined ? null : String(reference);
}

/** Port of `int(payment_data.get("brq_statuscode") or 0)` (payment_transaction.py:77). */
export function getStatusCode(paymentData: Readonly<Record<string, unknown>>): number {
  const raw = paymentData.brq_statuscode;
  if (!raw) {
    return 0;
  }
  return pythonInt(raw);
}

/** Port of the status-code dispatch (payment_transaction.py:77-96). */
export function getTransactionState(statusCode: number): BuckarooTransactionState {
  for (const [state, codes] of Object.entries(STATUS_CODES_MAPPING)) {
    if ((codes as readonly number[]).includes(statusCode)) {
      return state as BuckarooStatus;
    }
  }
  return 'unknown';
}

/**
 * The message Odoo passes to `_set_error` for a status code
 * (payment_transaction.py:84-96); null when the code sets another state.
 */
export function getStatusErrorMessage(statusCode: number): string | null {
  switch (getTransactionState(statusCode)) {
    case 'refused':
      return `Your payment was refused (code ${statusCode}). Please try again.`;
    case 'error':
      return `Code: ${statusCode}`;
    case 'unknown':
      return `Unknown status code: ${statusCode}.`;
    default:
      return null;
  }
}

/**
 * Port of `_apply_updates` (payment_transaction.py:54-96) as a decision plan:
 * the first comma-separated transaction key, the payment method mapping and
 * the state the status code selects.
 */
export function planApplyUpdates(paymentData: Readonly<Record<string, unknown>>): ApplyUpdatesPlan {
  const transactionKeys = paymentData.brq_transactions;
  if (!transactionKeys) {
    return { kind: 'missing-transaction-keys', errorMessage: MISSING_TRANSACTION_KEYS_MESSAGE };
  }
  const rawMethodCode = paymentData.brq_payment_method;
  const statusCode = getStatusCode(paymentData);
  return {
    kind: 'update',
    providerReference: String(transactionKeys).split(',')[0],
    paymentMethodCode:
      rawMethodCode === null || rawMethodCode === undefined
        ? null
        : resolvePaymentMethodCode(String(rawMethodCode)),
    statusCode,
    state: getTransactionState(statusCode),
    errorMessage: getStatusErrorMessage(statusCode),
  };
}

/**
 * Port of `_extract_amount_data` (payment_transaction.py:98-104) for
 * Buckaroo: `float(brq_amount)` and the raw `brq_currency`.
 */
export function extractAmountData(paymentData: Readonly<Record<string, unknown>>): AmountData {
  const currencyCode = paymentData.brq_currency;
  return {
    amount: pythonFloat(paymentData.brq_amount),
    currencyCode: currencyCode === null || currencyCode === undefined ? null : String(currencyCode),
  };
}
