// Pure port of payment_paymob/payment_transaction.py decisions.
//
// Source: odoo-old/addons/payment_paymob/models/payment_transaction.py (Odoo 20
// @ 67611077d3ee), plus the `payment` framework helpers it calls
// (`to_major_currency_units`, `to_minor_currency_units`, `split_partner_name`,
// `singularize_reference_prefix`) which have no ported home yet. Recordsets,
// ORM fields, API requests and state writes stay in the caller.

import { roundCurrency } from '@odoo/pkg-currency';

import { VISA_CURRENCY_DECIMALS } from './const';
import { RETURN_URL, WEBHOOK_URL } from './controller';

/** `res.currency` values the decisions read. */
export interface PaymobCurrency {
  readonly name: string;
  /** Effective ISO 4217 minor units: `CURRENCY_MINOR_UNITS.get(name, decimal_places)`. */
  readonly decimalPlaces: number;
}

/** Inputs of the reference prefix decision (`_compute_reference`, :18-39). */
export interface ReferencePrefixInput {
  readonly providerCode: string;
  readonly prefix?: string | null;
  readonly separator?: string;
  /** `_compute_reference_prefix(...) or None`; the ORM part stays in the caller. */
  readonly computedPrefix?: string | null;
  readonly now: Date;
}

/** Inputs of `_paymob_prepare_payment_request_payload` (:75-115). */
export interface PaymentRequestPayloadInput {
  readonly reference: string;
  readonly amount: number;
  readonly currency: PaymobCurrency;
  readonly isLive: boolean;
  readonly paymentMethodCode: string;
  readonly baseUrl: string;
  readonly partnerName: string;
  readonly partnerEmail?: string | null;
  readonly partnerAddress?: string | null;
  readonly partnerStateName?: string | null;
  readonly partnerPhone?: string | null;
  readonly partnerCountryCode?: string | null;
}

/** The intention payload Odoo sends to POST /v1/intention/. */
export interface PaymentRequestPayload {
  readonly special_reference: string;
  readonly amount: number;
  readonly currency: string;
  readonly payment_methods: string[];
  readonly notification_url: string;
  readonly redirection_url: string;
  readonly billing_data: {
    readonly first_name: string;
    readonly last_name: string;
    readonly email: string;
    readonly street: string;
    readonly state: string;
    readonly phone_number: string;
    readonly country: string;
  };
}

/** The intention response fields the rendering values read (:58-70). */
export interface PaymobIntentionResponse {
  readonly intention_order_id: string;
  readonly client_secret?: string | null;
}

/** `_get_specific_rendering_values` success result (:42-72). */
export interface PaymobRenderingValues {
  readonly providerReference: string;
  readonly apiUrl: string;
  readonly httpMethod: 'get';
  readonly urlParams: {
    readonly publicKey: string;
    readonly clientSecret: string | null;
  };
}

/** `_apply_updates` decision (:125-139). */
export type PaymobTransactionDecision =
  | { readonly state: 'pending' }
  | { readonly state: 'done' }
  | { readonly state: 'error'; readonly message: string };

/** `_extract_amount_data` result (:142-157). */
export interface PaymobAmountData {
  readonly amount: number;
  readonly currencyCode: string | null;
  readonly precisionDigits: number | null;
}

/**
 * Odoo `float_round(value, precision_digits=0, rounding_method='DOWN')`:
 * truncate towards zero after the ULP epsilon nudge. HALF-UP comes from
 * `roundCurrency`; the DOWN method has no public home yet.
 */
function truncToInteger(value: number): number {
  if (value === 0) return 0;
  const epsilon = 2 ** (Math.log2(Math.abs(value)) - 50);
  return Math.trunc(value + Math.sign(value) * epsilon);
}

/** `payment_utils.to_major_currency_units` (payment/utils.py). */
function toMajorCurrencyUnits(minorAmount: number, decimalPlaces: number): number {
  return roundCurrency(minorAmount, 1) / 10 ** decimalPlaces;
}

/** `payment_utils.to_minor_currency_units` (payment/utils.py). */
function toMinorCurrencyUnits(majorAmount: number, decimalPlaces: number): number {
  return truncToInteger(majorAmount * 10 ** decimalPlaces);
}

/** `split_partner_name`: first name(s), last name; Python's str.split rules. */
function splitPartnerName(partnerName: string): [string, string] {
  const parts = partnerName.split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    throw new Error('Cannot split an empty partner name'); // Python raises IndexError.
  }
  if (parts.length === 1) return [parts[0], ''];
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

/** `fields.Datetime.now().strftime('%Y%m%d%H%M%S')` in UTC. */
function formatDatetimeSuffix(now: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return (
    String(now.getUTCFullYear()) +
    pad(now.getUTCMonth() + 1) +
    pad(now.getUTCDate()) +
    pad(now.getUTCHours()) +
    pad(now.getUTCMinutes()) +
    pad(now.getUTCSeconds())
  );
}

/** `payment_utils.singularize_reference_prefix` with no max_length. */
function singularizeReferencePrefix(prefix: string | null, separator: string, now: Date): string {
  return `${prefix ?? 'tx'}${separator}${formatDatetimeSuffix(now)}`;
}

/**
 * `_compute_reference` (:18-39), Paymob branch: the prefix the base method
 * receives. Non-Paymob providers keep their prefix untouched.
 */
export function prepareReferencePrefix(input: ReferencePrefixInput): string | null {
  if (input.providerCode !== 'paymob') return input.prefix ?? null;
  const separator = input.separator ?? '-';
  const prefix = input.prefix || input.computedPrefix || null;
  return singularizeReferencePrefix(prefix, separator, input.now);
}

/** Odoo `urls.urljoin` for a trusted base and a rooted path. */
function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

/**
 * `_paymob_prepare_payment_request_payload` (:75-115): the intention payload.
 * Currency minor units and the base URL are plain inputs.
 */
export function preparePaymentRequestPayload(
  input: PaymentRequestPayloadInput,
): PaymentRequestPayload {
  const [partnerFirstName, partnerLastName] = splitPartnerName(input.partnerName);
  const paymentMethodCodes = [input.paymentMethodCode];
  // Oman Net needs both the Card and Oman Net integration ids (source comment).
  if (input.paymentMethodCode === 'omannet') paymentMethodCodes.push('card');
  const environment = input.isLive ? 'live' : 'test';
  return {
    special_reference: input.reference,
    amount: toMinorCurrencyUnits(input.amount, input.currency.decimalPlaces),
    currency: input.currency.name,
    payment_methods: paymentMethodCodes.map((code) => `${code.replaceAll('_', '')}${environment}`),
    notification_url: joinUrl(input.baseUrl, WEBHOOK_URL),
    redirection_url: joinUrl(input.baseUrl, RETURN_URL),
    billing_data: {
      first_name: partnerFirstName || partnerLastName || '',
      last_name: partnerLastName || '',
      email: input.partnerEmail || '',
      street: input.partnerAddress || '',
      state: input.partnerStateName || '',
      phone_number: (input.partnerPhone || '').replaceAll(' ', ''),
      country: input.partnerCountryCode || '',
    },
  };
}

/**
 * `_get_specific_rendering_values` (:42-72), success path: the provider
 * reference and the unified-checkout redirect values. The ValidationError
 * branch (`_set_error`, return {}) is caller flow.
 */
export function buildRenderingValues(input: {
  readonly paymobUrl: string;
  readonly publicKey: string;
  readonly intention: PaymobIntentionResponse;
}): PaymobRenderingValues {
  return {
    providerReference: input.intention.intention_order_id,
    apiUrl: `${input.paymobUrl}/unifiedcheckout/`,
    httpMethod: 'get',
    urlParams: {
      publicKey: input.publicKey,
      clientSecret: input.intention.client_secret ?? null,
    },
  };
}

/**
 * `_extract_reference` (:118-122): the Paymob reference, or null when the
 * provider is another one and Odoo would call `super()`.
 */
export function extractReference(
  providerCode: string,
  paymentData: Readonly<Record<string, unknown>>,
): string | null {
  if (providerCode !== 'paymob') return null;
  return (paymentData.merchant_order_id as string | undefined) ?? null;
}

/**
 * `_apply_updates` (:125-139), state decision. Paymob sends strings
 * ('true'/'false'); pending wins over success, as in Odoo's if/elif.
 */
export function decideTransactionState(
  paymentData: Readonly<Record<string, unknown>>,
): PaymobTransactionDecision {
  if (paymentData.pending === 'true') return { state: 'pending' };
  if (paymentData.success === 'true') return { state: 'done' };
  const message = paymentData['data.message'];
  return {
    state: 'error',
    message: `Reason: ${message === null || message === undefined ? 'None' : String(message)}`,
  };
}

/**
 * `_extract_amount_data` (:142-157): the amount in major units, the currency
 * code, and for Visa the decimals Paymob actually charges (so a rounded
 * amount still validates). `currency.decimalPlaces` is the effective ISO 4217
 * minor units.
 */
export function extractAmountData(
  paymentData: Readonly<Record<string, unknown>>,
  currency: PaymobCurrency,
): PaymobAmountData {
  const rawAmountCents = paymentData.amount_cents;
  if (rawAmountCents === null || rawAmountCents === undefined) {
    throw new TypeError("float() argument must be a string or a real number, not 'NoneType'");
  }
  const amountCents = Number(rawAmountCents);
  if (Number.isNaN(amountCents)) {
    throw new TypeError(`could not convert string to float: '${String(rawAmountCents)}'`);
  }
  return {
    amount: toMajorCurrencyUnits(amountCents, currency.decimalPlaces),
    currencyCode: (paymentData.currency as string | undefined) ?? null,
    precisionDigits:
      paymentData['source_data.sub_type'] === 'Visa'
        ? (VISA_CURRENCY_DECIMALS[currency.name] ?? null)
        : null,
  };
}
