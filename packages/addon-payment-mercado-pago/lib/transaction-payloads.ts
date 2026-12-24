// Pure port of the payload builders of payment_mercado_pago's
// payment.transaction (payment_transaction.py:21-203, Odoo 20 @
// 67611077d3ee). Recordsets, API calls, token records and the redirect form
// stay with the caller.
//
// Payload keys keep Odoo's snake_case because they are Mercado Pago's wire
// format.

import { floatRound } from '@odoo/pkg-currency/float-round';

import { CURRENCY_DECIMALS, PAYMENT_RETURN_ROUTE, WEBHOOK_ROUTE } from './const';
import { joinUrl, quote } from './urls';
import { splitPartnerName } from './values';

export interface BasePayloadValues {
  /** `provider_id.get_base_url()`. */
  readonly baseUrl: string;
  readonly reference: string;
  /** `company_id.name`, sent as the statement descriptor. */
  readonly companyName: string;
}

export interface BaseRequestPayload {
  external_reference: string;
  notification_url: string;
  statement_descriptor: string;
}

/**
 * _mercado_pago_prepare_base_request_payload (:129-143): the reference, the
 * webhook URL carrying the quoted reference, and the company statement
 * descriptor.
 */
export function baseRequestPayload(values: BasePayloadValues): BaseRequestPayload {
  const sanitizedReference = quote(values.reference, '/');
  return {
    external_reference: values.reference,
    notification_url: joinUrl(values.baseUrl, `${WEBHOOK_ROUTE}/${sanitizedReference}`),
    statement_descriptor: values.companyName,
  };
}

/**
 * _mercado_pago_convert_amount (:187-203): Mercado Pago's decimal precision,
 * rounded down. `minorUnits` is ISO 4217's exponent from the `payment`
 * addon; the addon's own CURRENCY_DECIMALS overrides it. Without either, the
 * amount is unchanged.
 */
export function convertAmount(
  amount: number,
  currencyName: string,
  minorUnits?: number | null,
): number {
  const decimalPlaces = CURRENCY_DECIMALS[currencyName] ?? minorUnits;
  if (decimalPlaces === undefined || decimalPlaces === null) return amount;
  return floatRound(amount, { precisionDigits: decimalPlaces, roundingMethod: 'DOWN' });
}

export interface PreferenceRequestValues extends BasePayloadValues {
  readonly currencyName: string;
  readonly amount: number;
  readonly currencyMinorUnits?: number | null;
  readonly partnerName: string | null;
  readonly partnerEmail: string | null;
  readonly partnerPhone: string | null;
  readonly partnerZip: string | null;
  readonly partnerAddress: string | null;
}

export interface PreferenceRequestPayload extends BaseRequestPayload {
  auto_return: 'all';
  back_urls: { success: string; pending: string; failure: string };
  items: Array<{ title: string; quantity: 1; currency_id: string; unit_price: number }>;
  payer: {
    name: string | null;
    email: string | null;
    phone: { number: string | null };
    address: { zip_code: string | null; street_name: string | null };
  };
}

/**
 * _mercado_pago_prepare_preference_request_payload (:48-76): the Checkout Pro
 * preference request.
 */
export function preferenceRequestPayload(
  values: PreferenceRequestValues,
): PreferenceRequestPayload {
  const returnUrl = joinUrl(values.baseUrl, PAYMENT_RETURN_ROUTE);
  return {
    ...baseRequestPayload(values),
    auto_return: 'all',
    back_urls: { success: returnUrl, pending: returnUrl, failure: returnUrl },
    items: [
      {
        title: values.reference,
        quantity: 1,
        currency_id: values.currencyName,
        unit_price: convertAmount(values.amount, values.currencyName, values.currencyMinorUnits),
      },
    ],
    payer: {
      name: values.partnerName,
      email: values.partnerEmail,
      phone: { number: values.partnerPhone },
      address: { zip_code: values.partnerZip, street_name: values.partnerAddress },
    },
  };
}

export interface CofPayloadValues {
  readonly tokenize: boolean;
  /** The transaction operation, e.g. 'online_direct', 'online_token', 'offline'. */
  readonly operation: string;
  /**
   * `provider_reference` of the token's first transaction sorted by id,
   * excluding this one. The caller resolves the recordset; null models none.
   */
  readonly firstTransactionReference?: string | null;
}

export interface CofPayload {
  type: 'CREDENTIAL_ON_FILE';
  sub_type: 'unscheduled';
  transaction_data: {
    first_transaction: boolean;
    storage: 'store' | 'stored';
    transaction_initiator: 'merchant' | 'customer';
    reference?: { id: string };
  };
}

/**
 * _mercado_pago_prepare_cof_payload (:106-127): the Credential on File data,
 * or null when a stored token has no earlier referenced transaction.
 */
export function cofPayload(values: CofPayloadValues): CofPayload | null {
  const transactionData: CofPayload['transaction_data'] = {
    first_transaction: values.tokenize,
    storage: values.tokenize ? 'store' : 'stored',
    transaction_initiator: values.operation === 'offline' ? 'merchant' : 'customer',
  };
  if (!values.tokenize) {
    if (!values.firstTransactionReference) return null;
    transactionData.reference = { id: values.firstTransactionReference };
  }
  return {
    type: 'CREDENTIAL_ON_FILE',
    sub_type: 'unscheduled',
    transaction_data: transactionData,
  };
}

export interface PaymentRequestValues extends BasePayloadValues {
  readonly partnerName: string;
  readonly partnerEmail: string | null;
  readonly currencyName: string;
  readonly amount: number;
  readonly currencyMinorUnits?: number | null;
  readonly tokenize: boolean;
  readonly operation: string;
  readonly firstTransactionReference?: string | null;
}

export interface PaymentRequestPayload extends BaseRequestPayload {
  additional_info: { items: Array<{ title: string; quantity: 1; unit_price: number }> };
  payer: { first_name: string; last_name: string; email: string | null };
  point_of_interaction?: CofPayload;
}

/**
 * _mercado_pago_prepare_payment_request_payload (:78-104): the direct
 * payment request, with the Credential on File data when the transaction
 * tokenizes.
 */
export function paymentRequestPayload(values: PaymentRequestValues): PaymentRequestPayload {
  const [firstName, lastName] = splitPartnerName(values.partnerName);
  const payload: PaymentRequestPayload = {
    ...baseRequestPayload(values),
    additional_info: {
      items: [
        {
          title: values.reference,
          quantity: 1,
          unit_price: convertAmount(values.amount, values.currencyName, values.currencyMinorUnits),
        },
      ],
    },
    payer: { first_name: firstName, last_name: lastName, email: values.partnerEmail },
  };
  if (values.tokenize) {
    const cof = cofPayload({
      tokenize: true,
      operation: values.operation,
      firstTransactionReference: values.firstTransactionReference ?? null,
    });
    if (cof) payload.point_of_interaction = cof;
  }
  return payload;
}

export interface TokenPaymentRequestValues extends BasePayloadValues {
  readonly cardTokenId: string;
  readonly customerId: string | null;
  readonly amount: number;
  readonly currencyName: string;
  readonly currencyMinorUnits?: number | null;
  readonly cof?: CofPayload | null;
}

export interface TokenPaymentRequestPayload extends BaseRequestPayload {
  additional_info: { items: Array<{ title: string; quantity: 1; unit_price: number }> };
  transaction_amount: number;
  token: string;
  installments: 1;
  payer: { type: 'customer'; id: string | null };
  point_of_interaction?: CofPayload;
}

/**
 * _send_payment_request (:145-185): the payment body sent with a card token.
 * The card-token request that produces `cardTokenId` is the caller's.
 */
export function tokenPaymentRequestPayload(
  values: TokenPaymentRequestValues,
): TokenPaymentRequestPayload {
  const unitPrice = convertAmount(values.amount, values.currencyName, values.currencyMinorUnits);
  const payload: TokenPaymentRequestPayload = {
    ...baseRequestPayload(values),
    additional_info: {
      items: [{ title: values.reference, quantity: 1, unit_price: unitPrice }],
    },
    transaction_amount: unitPrice,
    token: values.cardTokenId,
    installments: 1,
    payer: { type: 'customer', id: values.customerId },
  };
  if (values.cof) payload.point_of_interaction = values.cof;
  return payload;
}

export interface RenderingValues {
  readonly api_url: string;
  readonly http_method: 'get';
  readonly url_params: Readonly<Record<string, string>>;
}

/** payment_utils.extract_url_params (addons/payment/utils.py:97-110). */
function extractUrlParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [key, value] of new URL(url).searchParams) {
    params[key] = value;
  }
  return params;
}

/**
 * _get_specific_rendering_values (:41-46): the redirect form values built
 * from Mercado Pago's checkout URL. `extract_url_params` belongs to the
 * `payment` addon and is reproduced because it is the whole decision.
 */
export function renderingValues(apiUrl: string): RenderingValues {
  return { api_url: apiUrl, http_method: 'get', url_params: extractUrlParams(apiUrl) };
}
