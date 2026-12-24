// Pure parts of payment.transaction overrides.
// Source: odoo-old/addons/payment_dpo/models/payment_transaction.py (pinned
// 67611077d3ee). Helpers that override a generic method return null when the
// provider is not DPO so the caller can fall back to the generic behavior.

import {
  DPO_PAYMENT_PAGE_URL,
  DPO_PROVIDER_CODE,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  type DpoPaymentStatus,
} from './const';

/** Payment data as DPO sends it: string values, possibly absent. */
export type DpoPaymentData = Readonly<Record<string, string | null | undefined>>;

export interface DpoRenderingValues {
  readonly api_url: string;
  readonly http_method: 'get';
  readonly url_params: { readonly ID: string | null };
}

/**
 * Values that redirect the customer to the DPO payment page
 * (`_get_specific_rendering_values`, lines 18-35). `payv2.php` redirects to
 * `payv3.php` and drops POSTed params, so the form is a GET.
 */
export function getSpecificRenderingValues(
  providerCode: string,
  transactionToken: string | null,
): DpoRenderingValues | null {
  if (providerCode !== DPO_PROVIDER_CODE) {
    return null;
  }
  return {
    api_url: DPO_PAYMENT_PAGE_URL,
    http_method: 'get',
    url_params: { ID: transactionToken },
  };
}

/**
 * Split a partner name into first and last name
 * (`payment/utils.py:231-242`, used at line 49). Odoo raises IndexError on an
 * empty name; the port returns two empty strings.
 */
export function splitPartnerName(partnerName: string): readonly [string, string] {
  const parts = partnerName.split(/\s+/).filter((part) => part.length > 0);
  if (parts.length === 0) {
    return ['', ''];
  }
  if (parts.length === 1) {
    return [parts[0], ''];
  }
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

/** Odoo payment method code to DPO code, or null when unmapped (line 47). */
export function getPaymentMethodCode(paymentMethodCode: string | null): string | null {
  if (paymentMethodCode === null) {
    return null;
  }
  return PAYMENT_METHODS_MAPPING[paymentMethodCode] ?? null;
}

/**
 * Format the transaction creation date for `ServiceDate`
 * (`create_date.strftime("%Y/%m/%d %H:%M")`, line 50). Odoo's create_date is a
 * naive UTC datetime, so the UTC parts are used.
 */
export function formatServiceDate(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}/${pad(date.getUTCMonth() + 1)}/${pad(date.getUTCDate())} ` +
    `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
  );
}

export interface DpoTokenPayloadInput {
  readonly companyToken: string;
  /** Odoo payment method code; mapped to the DPO code, "None" when unmapped. */
  readonly paymentMethodCode: string | null;
  /** The amount formatted like Odoo's f-string of the transaction amount, e.g. "100.0". */
  readonly amount: string;
  readonly currencyName: string;
  readonly reference: string;
  readonly returnUrl: string;
  readonly partnerName: string;
  /** Null models an empty Odoo Char, which the source interpolates as "False". */
  readonly partnerEmail: string | null;
  readonly partnerCity: string | null;
  readonly partnerCountryCode: string | null;
  readonly partnerZip: string | null;
  readonly serviceRef: string;
  readonly createdAt: Date;
}

/**
 * The createToken request body (`_dpo_create_token` payload, lines 47-78).
 * Values are interpolated raw, exactly as the source does: no XML escaping is
 * added, so a reference containing "&" produces the same invalid XML as Odoo.
 */
export function buildTokenPayload(input: DpoTokenPayloadInput): string {
  const [firstName, lastName] = splitPartnerName(input.partnerName);
  const paymentMethod = getPaymentMethodCode(input.paymentMethodCode);
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<API3G>',
    `<CompanyToken>${input.companyToken}</CompanyToken>`,
    '<Request>createToken</Request>',
    '<Transaction>',
    `<DefaultPayment>${paymentMethod ?? 'None'}</DefaultPayment>`,
    `<PaymentAmount>${input.amount}</PaymentAmount>`,
    `<PaymentCurrency>${input.currencyName}</PaymentCurrency>`,
    `<CompanyRef>${input.reference}</CompanyRef>`,
    `<RedirectURL>${input.returnUrl}</RedirectURL>`,
    `<BackURL>${input.returnUrl}</BackURL>`,
    `<customerEmail>${input.partnerEmail ?? 'False'}</customerEmail>`,
    `<customerFirstName>${firstName}</customerFirstName>`,
    `<customerLastName>${lastName}</customerLastName>`,
    `<customerCity>${input.partnerCity ?? ''}</customerCity>`,
    `<customerCountry>${input.partnerCountryCode ?? ''}</customerCountry>`,
    `<customerZip>${input.partnerZip ?? ''}</customerZip>`,
    '</Transaction>',
    '<Services>',
    '<Service>',
    `<ServiceType>${input.serviceRef}</ServiceType>`,
    `<ServiceDescription>${input.reference}</ServiceDescription>`,
    `<ServiceDate>${formatServiceDate(input.createdAt)}</ServiceDate>`,
    '</Service>',
    '</Services>',
    '</API3G>',
  ].join('');
}

/**
 * Transaction reference from the payment data
 * (`_extract_reference`, lines 90-95). The generic "reference" key is the
 * caller's fallback; the port returns null for another provider.
 */
export function extractReference(providerCode: string, paymentData: DpoPaymentData): string | null {
  if (providerCode !== DPO_PROVIDER_CODE) {
    return null;
  }
  return paymentData.CompanyRef ?? null;
}

export interface DpoPaymentUpdatePlan {
  /** The Odoo transaction state the caller writes. */
  readonly state: 'pending' | 'done' | 'cancel' | 'error';
  /** The message passed to `_set_error`; null for the other states. */
  readonly message: string | null;
  readonly statusCode: string | null;
  /** False when Odoo also logs the "invalid payment status" warning. */
  readonly knownStatus: boolean;
}

function isStatusIn(statusCode: string | null, status: DpoPaymentStatus): boolean {
  return statusCode !== null && PAYMENT_STATUS_MAPPING[status].includes(statusCode);
}

/** Python's `%s` of a missing value is "None". */
function pythonString(value: string | null | undefined): string {
  return value == null ? 'None' : value;
}

/**
 * The state decision of `_apply_updates` (lines 97-127). The authorized codes
 * also set the transaction to done, as the source calls `_set_done` for both
 * buckets. The record write, error logging and translation stay in the caller.
 */
export function planPaymentUpdate(
  providerCode: string,
  paymentData: DpoPaymentData,
): DpoPaymentUpdatePlan | null {
  if (providerCode !== DPO_PROVIDER_CODE) {
    return null;
  }
  const statusCode = paymentData.Result ?? null;
  const base = { statusCode, knownStatus: true } as const;
  if (isStatusIn(statusCode, 'pending')) {
    return { ...base, state: 'pending', message: null };
  }
  if (isStatusIn(statusCode, 'authorized') || isStatusIn(statusCode, 'done')) {
    return { ...base, state: 'done', message: null };
  }
  if (isStatusIn(statusCode, 'cancel')) {
    return { ...base, state: 'cancel', message: null };
  }
  if (isStatusIn(statusCode, 'error')) {
    return {
      ...base,
      state: 'error',
      message:
        'An error occurred during processing of your payment ' +
        `(code ${pythonString(statusCode)}: ${pythonString(paymentData.ResultExplanation)}). ` +
        'Please try again.',
    };
  }
  return {
    state: 'error',
    message: `Unknown status code: ${pythonString(statusCode)}`,
    statusCode,
    knownStatus: false,
  };
}

export interface DpoAmountData {
  readonly amount: number | null;
  readonly currencyCode: string | null;
}

/**
 * Amount and currency from the payment data (`_extract_amount_data`, lines
 * 129-136). Odoo calls `float(amount)`; the port returns null for a missing
 * amount and NaN for a non-numeric one instead of raising.
 */
export function extractAmountData(
  providerCode: string,
  paymentData: DpoPaymentData,
): DpoAmountData | null {
  if (providerCode !== DPO_PROVIDER_CODE) {
    return null;
  }
  const amount = paymentData.TransactionAmount;
  return {
    amount: amount == null || amount === '' ? null : Number(amount),
    currencyCode: paymentData.TransactionCurrency ?? null,
  };
}
