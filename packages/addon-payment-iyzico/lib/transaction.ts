// Payment transaction decisions: the checkout-form payload, the redirect
// rendering values, the payment-data update plan and amount extraction.
//
// Source: odoo-old/addons/payment_iyzico/models/payment_transaction.py
// (Odoo 20 @ 67611077d3ee). Recordsets and ORM fields stay in the caller:
// these functions take plain values (transaction id, amount, partner
// snapshot, base URL, language) and return plain data.
//
// The request payload keys (basketItems, buyer, callbackUrl, ...) are Iyzico's
// API contract and keep their exact spelling.

import { PAYMENT_METHODS_MAPPING, PAYMENT_RETURN_ROUTE, PAYMENT_STATUS_MAPPING } from './const';
import { paymentLocale } from './locale';
import { extractUrlParams, joinUrl, quotePlus } from './url';

/** A parsed JSON payment payload, as the provider or webhook sends it. */
export type PaymentData = Readonly<Record<string, unknown>>;

/** Python truthiness of a JSON value; NaN and empty containers are handled. */
function pyTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false) {
    return false;
  }
  if (typeof value === 'number') {
    return Number.isNaN(value) || value !== 0;
  }
  if (typeof value === 'string') {
    return value !== '';
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (typeof value === 'object') {
    return Object.keys(value).length > 0;
  }
  return true;
}

/** Python str() for the scalar values that appear in payment data. */
function pyStr(value: unknown): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (value === true) {
    return 'True';
  }
  if (value === false) {
    return 'False';
  }
  return String(value);
}

/** The characters Python str.split() treats as whitespace. */
const PYTHON_WHITESPACE =
  /[ \t\n\r\v\f\u001c-\u001f\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/;

/**
 * payment/utils.py split_partner_name: first name (all but the last word) and
 * last name (the last word), split on Python whitespace. An empty name has no
 * words; Odoo would raise IndexError, this returns two empty strings.
 */
export function splitPartnerName(partnerName: string): readonly [string, string] {
  const parts = partnerName.split(PYTHON_WHITESPACE).filter((part) => part !== '');
  if (parts.length === 0) {
    return ['', ''];
  }
  if (parts.length === 1) {
    return [parts[0], ''];
  }
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

/** str(id).zfill(5) for a positive record id. */
function identityNumber(partnerId: number): string {
  return String(partnerId).padStart(5, '0');
}

/** The partner fields the payload reads. */
export interface PartnerSnapshot {
  readonly id: number;
  readonly name: string;
  readonly address: string;
  readonly city: string;
  readonly countryName: string;
  readonly email: string;
}

/** The transaction and provider values _iyzico_prepare_cf_initialize_payload reads. */
export interface CfInitializeInput {
  readonly transactionId: number;
  readonly amount: number;
  readonly reference: string;
  readonly partner: PartnerSnapshot;
  /** currency_id.name. */
  readonly currencyName: string;
  /** env.lang, e.g. 'tr_TR'. */
  readonly language: string;
  /** provider.get_base_url(). */
  readonly baseUrl: string;
}

export interface BasketItem {
  readonly id: number;
  readonly price: number;
  readonly name: 'Odoo purchase';
  readonly category1: 'Service';
  readonly itemType: 'VIRTUAL';
}

export interface BillingAddress {
  readonly address: string;
  readonly contactName: string;
  readonly city: string;
  readonly country: string;
}

export interface Buyer {
  readonly id: number;
  readonly name: string;
  readonly surname: string;
  readonly identityNumber: string;
  readonly email: string;
  readonly registrationAddress: string;
  readonly city: string;
  readonly country: string;
  readonly ip: '0';
}

/** The CF-initialize request body. */
export interface CfInitializePayload {
  readonly basketItems: readonly BasketItem[];
  readonly billingAddress: BillingAddress;
  readonly buyer: Buyer;
  readonly callbackUrl: string;
  readonly basketId: string;
  readonly currency: string;
  readonly locale: 'tr' | 'en';
  readonly paidPrice: number;
  readonly paymentSource: 'ODOO';
  readonly price: number;
}

/** The return URL: the payment return route with the transaction reference. */
function returnUrl(baseUrl: string, reference: string): string {
  return `${joinUrl(baseUrl, PAYMENT_RETURN_ROUTE)}?tx_ref=${quotePlus(reference)}`;
}

/**
 * _iyzico_prepare_cf_initialize_payload: the checkout-form request body. The
 * basket item is a dummy required by Iyzico; prices are the transaction
 * amount and the callback carries the reference.
 */
export function prepareCfInitializePayload(input: CfInitializeInput): CfInitializePayload {
  const [firstName, lastName] = splitPartnerName(input.partner.name);
  return {
    basketItems: [
      {
        id: input.transactionId,
        price: input.amount,
        name: 'Odoo purchase',
        category1: 'Service',
        itemType: 'VIRTUAL',
      },
    ],
    billingAddress: {
      address: input.partner.address,
      contactName: input.partner.name,
      city: input.partner.city,
      country: input.partner.countryName,
    },
    buyer: {
      id: input.partner.id,
      name: firstName,
      surname: lastName,
      identityNumber: identityNumber(input.partner.id),
      email: input.partner.email,
      registrationAddress: input.partner.address,
      city: input.partner.city,
      country: input.partner.countryName,
      ip: '0',
    },
    callbackUrl: returnUrl(input.baseUrl, input.reference),
    basketId: input.reference,
    currency: input.currencyName,
    locale: paymentLocale(input.language),
    paidPrice: input.amount,
    paymentSource: 'ODOO',
    price: input.amount,
  };
}

/**
 * The keys _get_specific_rendering_values hands to the redirect form. They
 * keep Odoo's spelling because they are the redirect form's contract.
 */
export interface RenderingValues {
  readonly api_url: string;
  readonly http_method: 'get';
  readonly url_params: Readonly<Record<string, string>>;
}

/**
 * _get_specific_rendering_values: the payment page URL, the GET method and
 * the URL's query parameters extracted so the form can pass them as inputs.
 */
export function buildRenderingValues(paymentPageUrl: string): RenderingValues {
  return {
    api_url: paymentPageUrl,
    http_method: 'get',
    url_params: extractUrlParams(paymentPageUrl),
  };
}

/**
 * _get_pm_from_code with const.PAYMENT_METHODS_MAPPING: the Iyzico-specific
 * code is mapped back to its generic code, then looked up among the provider's
 * payment methods. Null means no method matched.
 */
export function resolvePaymentMethodCode(
  specificCode: string,
  availableCodes: readonly string[],
): string | null {
  const specificToGeneric: Record<string, string> = {};
  for (const [generic, specific] of Object.entries(PAYMENT_METHODS_MAPPING)) {
    specificToGeneric[specific] = generic;
  }
  const genericCode = specificToGeneric[specificCode] ?? specificCode;
  return availableCodes.includes(genericCode) ? genericCode : null;
}

/** The state decision of _apply_updates. */
export type PaymentStatusOutcome =
  | { readonly state: 'pending' }
  | { readonly state: 'done' }
  | {
      readonly state: 'error';
      readonly message: string;
      /** True for a status outside PAYMENT_STATUS_MAPPING (Odoo logs a warning). */
      readonly unknownStatus: boolean;
    };

/**
 * The status branch of _apply_updates: pending statuses set pending, SUCCESS
 * sets done, FAILURE sets an error with the provider explanation, anything
 * else sets an error naming the unknown status.
 */
export function paymentStatusOutcome(status: unknown, explanation?: unknown): PaymentStatusOutcome {
  const code = typeof status === 'string' ? status : null;
  if (code !== null && PAYMENT_STATUS_MAPPING.pending.includes(code)) {
    return { state: 'pending' };
  }
  if (code !== null && PAYMENT_STATUS_MAPPING.done.includes(code)) {
    return { state: 'done' };
  }
  if (code !== null && PAYMENT_STATUS_MAPPING.error.includes(code)) {
    return {
      state: 'error',
      unknownStatus: false,
      message: `An error occurred during processing of your payment (code ${pyStr(
        status,
      )}: ${pyStr(explanation)}). Please try again.`,
    };
  }
  return {
    state: 'error',
    unknownStatus: true,
    message: `Unknown status code: ${pyStr(status)}`,
  };
}

/** What _apply_updates writes, for the caller to apply. */
export interface ApplyUpdatesPlan {
  /** payment_data.paymentId, null when absent. */
  readonly providerReference: string | number | null;
  /** The generic payment method code to assign, null to keep the current one. */
  readonly paymentMethodCode: string | null;
  readonly outcome: PaymentStatusOutcome;
}

/**
 * _apply_updates: the provider reference, the payment method brand and the
 * state decision from the payment data. The payment method code is the card
 * association when a card type is present, 'bank_transfer' when a bank name
 * is, and empty otherwise; it is lowercased and mapped before the lookup.
 */
export function planApplyUpdates(
  paymentData: PaymentData,
  availablePaymentMethodCodes: readonly string[],
): ApplyUpdatesPlan {
  let rawCode = '';
  if (pyTruthy(paymentData.cardType)) {
    rawCode = String(paymentData.cardAssociation ?? '');
  } else if (pyTruthy(paymentData.bankName)) {
    rawCode = 'bank_transfer';
  }
  const paymentId = paymentData.paymentId;
  return {
    providerReference:
      typeof paymentId === 'string' || typeof paymentId === 'number' ? paymentId : null,
    paymentMethodCode: resolvePaymentMethodCode(rawCode.toLowerCase(), availablePaymentMethodCodes),
    outcome: paymentStatusOutcome(paymentData.paymentStatus, paymentData.errorMessage),
  };
}

/** The amount data _extract_amount_data returns. */
export interface AmountData {
  /** payment_data.price, uncoerced by Odoo; only JSON scalars are kept. */
  readonly amount: number | string | null;
  /** payment_data.currency. */
  readonly currencyCode: string | null;
}

/** _extract_amount_data: the price and currency of the payment data. */
export function extractAmountData(paymentData: PaymentData): AmountData {
  const price = paymentData.price;
  const currency = paymentData.currency;
  return {
    amount: typeof price === 'number' || typeof price === 'string' ? price : null,
    currencyCode: typeof currency === 'string' ? currency : null,
  };
}
