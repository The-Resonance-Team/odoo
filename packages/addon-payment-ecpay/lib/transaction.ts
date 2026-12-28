// ECPay transaction decisions.
// Source: Odoo 20 addons/payment_ecpay/models/payment_transaction.py.

import { computeReference, getLanguageCode, singularizeReferencePrefix } from '@odoo/addon-payment';

import {
  LANGUAGE_CODES_MAPPING,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_METHODS_RESPONSE_MAPPING,
  PAYMENT_RETURN_ROUTE,
  SUCCESS_CODE_MAPPING,
  WEBHOOK_ROUTE,
} from './const';
import { computeEcpayCheckMacValue, type EcpayScalar } from './signature';

/** The ECPay provider code. */
export const ECPAY_PROVIDER_CODE = 'ecpay';

/**
 * `_compute_reference` for ECPay (payment_transaction.py:15-40).
 *
 * ECPay references must be unique per merchant account, alphanumeric, and at most 20 chars.
 * Odoo always builds a singularized prefix (separator "", max_length 20) and ignores any
 * caller-supplied prefix, then delegates to the base `_compute_reference` with separator "".
 */
export function computeEcpayReference(options: {
  readonly now: Date;
  readonly existingReferences: readonly string[];
}): string {
  const prefix = singularizeReferencePrefix(options.now, 'tx', '', 20);
  return computeReference({
    prefix,
    separator: '',
    existingReferences: options.existingReferences,
    now: options.now,
  });
}

/**
 * All ECPay-level payment method codes declared in the mapping.
 * Odoo computes this as the union of every mapped list (payment_transaction.py:62-64).
 */
export function allMappedEcpayPaymentMethodCodes(): readonly string[] {
  const all: string[] = [];
  for (const codes of Object.values(PAYMENT_METHODS_MAPPING)) {
    for (const code of codes) {
      if (!all.includes(code)) all.push(code);
    }
  }
  return all;
}

/**
 * The ECPay IgnorePayment value for a selected Odoo payment method code.
 *
 * Odoo (payment_transaction.py:62-67): all mapped ECPay codes minus the codes for the
 * selected Odoo method, joined by '#'. Python set iteration is arbitrary; this port
 * sorts the result for determinism while preserving the same set.
 */
export function computeIgnoredPaymentMethods(paymentMethodCode: string): string {
  const selected = new Set(PAYMENT_METHODS_MAPPING[paymentMethodCode] ?? []);
  return allMappedEcpayPaymentMethodCodes()
    .filter((code) => !selected.has(code))
    .sort()
    .join('#');
}

/** Format a UTC Date as ECPay's MerchantTradeDate in Asia/Taipei (YYYY/MM/DD HH:MM:SS). */
export function formatEcpayTradeDate(createDateUtc: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(createDateUtc);

  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}/${get('month')}/${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

export interface EcpayRenderingInput {
  readonly apiUrl: string;
  readonly merchantId: string;
  readonly hashKey: string;
  readonly hashIv: string;
  readonly reference: string;
  readonly amount: number;
  readonly createDateUtc: Date;
  readonly paymentMethodCode: string;
  readonly baseUrl: string;
  /** The user language (e.g. "en_US"); omitted/unknown languages omit the Language param. */
  readonly language?: string | null;
}

/** The ECPay-specific rendering values returned to the redirect form. */
export interface EcpayRenderingValues {
  readonly api_url: string;
  readonly url_params: Readonly<Record<string, EcpayScalar>>;
}

/**
 * `_get_specific_rendering_values` (payment_transaction.py:42-97).
 *
 * Builds the ECPay AIO checkout form payload: the URL params (including the
 * CheckMacValue signature) and the API URL. The caller supplies provider credentials,
 * the transaction fields, the base URL and the language.
 */
export function buildEcpayRenderingValues(input: EcpayRenderingInput): EcpayRenderingValues {
  const urlParams: Record<string, EcpayScalar> = {
    MerchantID: input.merchantId,
    MerchantTradeNo: input.reference,
    MerchantTradeDate: formatEcpayTradeDate(input.createDateUtc),
    PaymentType: 'aio',
    TotalAmount: Math.trunc(input.amount),
    TradeDesc: 'ECPay from Odoo',
    ItemName: input.reference,
    ReturnURL: joinBaseUrl(input.baseUrl, WEBHOOK_ROUTE),
    ChoosePayment: 'ALL',
    EncryptType: '1',
    ClientBackURL: joinBaseUrl(input.baseUrl, PAYMENT_RETURN_ROUTE),
    OrderResultURL: joinBaseUrl(input.baseUrl, PAYMENT_RETURN_ROUTE),
    IgnorePayment: computeIgnoredPaymentMethods(input.paymentMethodCode),
  };

  // Find the language code based on the user lang; ECPay defaults to zh_TW if omitted.
  // Odoo passes fallback=None; use an empty fallback so only exact/country matches apply.
  const languageCode = getLanguageCode(input.language ?? 'en_US', LANGUAGE_CODES_MAPPING, '');
  if (languageCode) {
    urlParams.Language = languageCode;
  }

  urlParams.CheckMacValue = computeEcpayCheckMacValue(urlParams, {
    hashKey: input.hashKey,
    hashIv: input.hashIv,
  });

  return { api_url: input.apiUrl, url_params: urlParams };
}

function joinBaseUrl(baseUrl: string, route: string): string {
  const base = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  const path = route.startsWith('/') ? route : `/${route}`;
  return `${base}${path}`;
}

/**
 * `_extract_reference` (payment_transaction.py:99-107).
 * ECPay sends the merchant trade number as the reference.
 */
export function extractEcpayReference(
  paymentData: Readonly<Record<string, unknown>>,
): string | null {
  const ref = paymentData['MerchantTradeNo'];
  return typeof ref === 'string' ? ref : null;
}

/** Extracted amount and currency from an ECPay notification. */
export interface EcpayAmountData {
  readonly amount: number;
  readonly currencyCode: string;
}

/**
 * `_extract_amount_data` (payment_transaction.py:142-149).
 * Amount comes from TradeAmt; currency is the transaction currency (caller-supplied).
 */
export function extractEcpayAmountData(
  paymentData: Readonly<Record<string, unknown>>,
  currencyCode: string,
): EcpayAmountData {
  const raw = paymentData['TradeAmt'];
  const amount = typeof raw === 'number' ? raw : Number(raw);
  return { amount, currencyCode };
}

/** The state transition decided from an ECPay notification. */
export type EcpayUpdatePlan =
  | {
      readonly providerReference: string | null;
      readonly paymentMethodCode: string | null;
      readonly state: 'done';
      readonly errorMessage: null;
    }
  | {
      readonly providerReference: string | null;
      readonly paymentMethodCode: string | null;
      readonly state: 'error';
      readonly errorMessage: string;
    };

/**
 * `_apply_updates` (payment_transaction.py:109-140).
 *
 * Decides the provider reference, resolved payment method and resulting transaction state
 * from ECPay payment data. The ORM writes (`_set_done` / `_set_error`) are caller-supplied.
 */
export function planEcpayTransactionUpdate(
  paymentData: Readonly<Record<string, unknown>>,
): EcpayUpdatePlan {
  const providerReferenceRaw = paymentData['TradeNo'];
  const providerReference = typeof providerReferenceRaw === 'string' ? providerReferenceRaw : null;

  const paymentTypeRaw = paymentData['PaymentType'];
  const paymentType = typeof paymentTypeRaw === 'string' ? paymentTypeRaw : null;
  const paymentMethodCode = paymentType
    ? (PAYMENT_METHODS_RESPONSE_MAPPING[paymentType] ?? null)
    : null;

  const returnCodeRaw = paymentData['RtnCode'];
  const returnCode =
    returnCodeRaw === undefined || returnCodeRaw === null ? '' : String(returnCodeRaw);

  if (!returnCode) {
    return {
      providerReference,
      paymentMethodCode,
      state: 'error',
      errorMessage: 'Received data with missing return code.',
    };
  }

  if (SUCCESS_CODE_MAPPING.done.includes(returnCode)) {
    return { providerReference, paymentMethodCode, state: 'done', errorMessage: null };
  }

  const returnMessageRaw = paymentData['RtnMsg'];
  const returnMessage =
    returnMessageRaw === undefined || returnMessageRaw === null ? '' : String(returnMessageRaw);
  return {
    providerReference,
    paymentMethodCode,
    state: 'error',
    errorMessage: `An error occurred (return code ${returnCode}; return message ${returnMessage}).`,
  };
}
