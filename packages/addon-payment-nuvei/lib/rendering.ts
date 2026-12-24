// Pure port of `payment.transaction._get_specific_rendering_values`.
// Source: odoo-old/addons/payment_nuvei/models/payment_transaction.py:21-100
// (pinned 67611077d3ee). The transaction record, its partner/currency/provider
// fields, phone formatting, the access token and the redirect form stay with
// the caller; everything below takes plain values.
//
// Unlike Odoo's mixed dict of Python values, `urlParams` is all strings,
// formatted exactly as `str()` would render them into the redirect form. That
// keeps the checksum exact for integer-valued floats such as webpay's 1000.0.

import { floatRound } from '@odoo/pkg-currency/float-round';

import {
  FULL_NAME_METHODS,
  INTEGER_METHODS,
  PAYMENT_METHODS_MAPPING,
  RETURN_URL,
  WEBHOOK_URL,
} from './constants';
import { getApiUrl } from './provider';
import { pythonFloatStr, splitPartnerName, truncateCodePoints, urlEncode } from './python';
import { calculateSignature } from './signature';

/** The `UserError` raised when a full-name method gets an incomplete name (lines 35-41). */
export class FullNameRequiredError extends Error {
  readonly paymentMethodName: string;

  constructor(paymentMethodName: string) {
    super(`${paymentMethodName} requires both a first and last name.`);
    this.name = 'FullNameRequiredError';
    this.paymentMethodName = paymentMethodName;
  }
}

/** The partner fields the rendering values read (payment_transaction.py:43-96). */
export interface RenderingPartner {
  readonly address?: string | null;
  readonly city?: string | null;
  readonly countryCode: string;
  readonly email?: string | null;
  readonly lang: string;
  readonly stateCode?: string | null;
  readonly zip?: string | null;
}

export interface RenderingValuesInput {
  readonly providerCode: string;
  readonly partnerName: string;
  readonly partner: RenderingPartner;
  readonly paymentMethodCode: string;
  readonly paymentMethodName: string;
  readonly amount: number;
  readonly currencyName: string;
  readonly currencyDecimalPlaces: number;
  /** `partner_phone` already formatted by phone_validation, or null. */
  readonly phone: string | null;
  readonly baseUrl: string;
  readonly reference: string;
  /** `payment.utils.generate_access_token(reference)`, computed by the caller. */
  readonly accessToken: string;
  /** `uuid4()`, passed in so the result is deterministic. */
  readonly userTokenId: string;
  /** `create_date.strftime("%Y-%m-%d.%H:%M:%S")`, in the record's timezone. */
  readonly timestamp: string;
  readonly merchantIdentifier: string;
  readonly siteIdentifier: string;
  readonly secretKey: string;
  readonly isLive: boolean;
}

export interface RenderingValues {
  readonly apiUrl: string;
  readonly urlParams: Readonly<Record<string, string>>;
}

/**
 * The amount rounding of lines 43-47: integer-only methods drop every decimal,
 * the others keep the currency's decimal places, always rounding DOWN.
 */
export function roundAmount(
  amount: number,
  paymentMethodCode: string,
  currencyDecimalPlaces: number,
): number {
  const precisionDigits = INTEGER_METHODS.includes(paymentMethodCode) ? 0 : currencyDecimalPlaces;
  return floatRound(amount, { precisionDigits, roundingMethod: 'DOWN' });
}

/**
 * `_get_specific_rendering_values` (payment_transaction.py:21-100).
 *
 * Returns null when the provider is not Nuvei, the point where Odoo calls
 * `super()`; that provider-specific result stays with the caller.
 */
export function buildRenderingValues(input: RenderingValuesInput): RenderingValues | null {
  if (input.providerCode !== 'nuvei') return null;

  const [firstName, lastName] = splitPartnerName(input.partnerName);
  if (FULL_NAME_METHODS.includes(input.paymentMethodCode) && !(firstName && lastName)) {
    throw new FullNameRequiredError(input.paymentMethodName);
  }

  const roundedAmount = roundAmount(
    input.amount,
    input.paymentMethodCode,
    input.currencyDecimalPlaces,
  );
  const roundedAmountText = pythonFloatStr(roundedAmount);

  const returnUrl = `${input.baseUrl}${RETURN_URL}`;
  const cancelErrorUrl = `${returnUrl}?${urlEncode({
    tx_ref: input.reference,
    error_access_token: input.accessToken,
  })}`;

  const urlParams: Record<string, string> = {
    address1: input.partner.address ?? '',
    city: input.partner.city ?? '',
    country: input.partner.countryCode,
    currency: input.currencyName,
    email: input.partner.email ?? '',
    encoding: 'UTF-8',
    first_name: truncateCodePoints(firstName, 30),
    item_amount_1: roundedAmountText,
    item_name_1: input.reference,
    item_quantity_1: '1',
    productId: input.reference,
    last_name: truncateCodePoints(lastName, 40),
    merchantLocale: input.partner.lang,
    merchant_id: input.merchantIdentifier,
    merchant_site_id: input.siteIdentifier,
    payment_method_mode: 'filter',
    payment_method: PAYMENT_METHODS_MAPPING[input.paymentMethodCode] ?? input.paymentMethodCode,
    phone1: input.phone ?? '',
    state: input.partner.stateCode ?? '',
    user_token_id: input.userTokenId,
    time_stamp: input.timestamp,
    total_amount: roundedAmountText,
    version: '4.0.0',
    zip: input.partner.zip ?? '',
    back_url: cancelErrorUrl,
    error_url: cancelErrorUrl,
    notify_url: `${input.baseUrl}${WEBHOOK_URL}`,
    pending_url: returnUrl,
    success_url: returnUrl,
  };
  const checksum = calculateSignature(urlParams, input.secretKey, false);
  return { apiUrl: getApiUrl(input.isLive), urlParams: { ...urlParams, checksum } };
}
