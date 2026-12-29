// Request payloads and rendering values of Xendit payment transactions.
// Source: odoo-old/addons/payment_xendit/models/payment_transaction.py (pinned 67611077d3ee).
//
// Only plain values are built here. The API calls, recordsets, provider-reference writes and
// state changes are the caller's. Payload keys keep Xendit's JSON names; internal results use
// camelCase.

import { FPX_METHODS, PAYMENT_METHODS_MAPPING, XENDIT_RETURN_URL } from './const';
import { getRoundedAmount } from './rounding';
import { urlEncode, urlJoin } from './urls';

/** A decoded JSON payload. */
export type XenditPayload = Record<string, unknown>;

/**
 * `payment.utils.split_partner_name` (addons/payment/utils.py:231-242), kept here because the
 * `payment` addon is not part of this rewrite yet: whitespace-separated words, the last one is
 * the last name, everything before it the first name.
 */
export function splitPartnerName(partnerName: string): readonly [string, string] {
  const parts = partnerName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return [parts[0] ?? '', ''];
  }
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1] as string];
}

function keepAlphanumeric(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, '');
}

export interface InvoiceRequestPayloadInput {
  readonly reference: string;
  readonly amount: number;
  readonly currencyName: string;
  readonly currencyDecimalPlaces: number;
  /** The transaction operation, e.g. 'online', 'online_token', 'offline' or 'validation'. */
  readonly operation: string;
  readonly partnerName: string;
  readonly partnerId: number;
  readonly partnerEmail?: string | null;
  readonly partnerPhone?: string | null;
  readonly paymentMethodCode: string;
  readonly companyCountryCode?: string | null;
  readonly tokenize?: boolean;
  readonly redirectUrl: string;
  /** `payment.utils.generate_access_token(reference, amount)`, which needs a secret. */
  readonly accessToken: string;
  /** A UUID string; only its first 8 hex digits are used, like `uuid4().hex[:8]`. */
  readonly uuid: string;
}

export interface InvoiceRequestCustomer {
  reference_id: string;
  type: 'INDIVIDUAL';
  individual_detail: { given_names: string; surname?: string };
  email?: string;
  mobile_number?: string;
}

/** The Payment Sessions request payload (payment_transaction.py:161-231). */
export interface InvoiceRequestPayload {
  reference_id: string;
  session_type: 'PAY' | 'SAVE';
  mode: 'PAYMENT_LINK';
  amount: number;
  description: string;
  customer: InvoiceRequestCustomer;
  success_return_url: string;
  cancel_return_url: string;
  allowed_payment_channels: string[];
  currency: string;
  country?: string;
  allow_save_payment_method?: 'FORCED';
  channel_properties?: { cards: { card_on_file_type: 'CUSTOMER_UNSCHEDULED' } };
}

/**
 * _xendit_prepare_invoice_request_payload (161-231): the session request for the transaction.
 * The name is kept from the legacy invoices API; the payload targets Payment Sessions.
 */
export function buildInvoiceRequestPayload(
  input: InvoiceRequestPayloadInput,
): InvoiceRequestPayload {
  const successUrlParams = urlEncode({
    tx_ref: input.reference,
    access_token: input.accessToken,
    success: 'true',
  });
  const [rawFirstName, rawLastName] = splitPartnerName(input.partnerName);
  const partnerFirstName = keepAlphanumeric(rawFirstName);
  const partnerLastName = keepAlphanumeric(rawLastName);

  const isValidation = input.operation === 'validation';
  const amount = isValidation
    ? 0
    : getRoundedAmount({
        amount: input.amount,
        currencyName: input.currencyName,
        currencyDecimalPlaces: input.currencyDecimalPlaces,
      });

  const payload: InvoiceRequestPayload = {
    reference_id: input.reference,
    session_type: isValidation ? 'SAVE' : 'PAY',
    mode: 'PAYMENT_LINK',
    amount,
    description: input.reference,
    customer: {
      reference_id: `customer${input.partnerId}${input.uuid.replace(/-/g, '').slice(0, 8)}`,
      type: 'INDIVIDUAL',
      individual_detail: {
        // Xendit requires the given names and rejects empty values.
        given_names: partnerFirstName || partnerLastName || 'Customer',
      },
    },
    success_return_url: `${input.redirectUrl}?${successUrlParams}`,
    cancel_return_url: input.redirectUrl,
    allowed_payment_channels: [
      PAYMENT_METHODS_MAPPING[input.paymentMethodCode] ?? input.paymentMethodCode.toUpperCase(),
    ],
    currency: input.currencyName,
  };

  if (partnerFirstName && partnerLastName) {
    payload.customer.individual_detail.surname = partnerLastName;
  }
  // The channels available depend on the merchant's country, not the customer's.
  if (input.companyCountryCode) {
    payload.country = input.companyCountryCode;
  }
  if (input.paymentMethodCode === 'fpx') {
    payload.allowed_payment_channels = [...FPX_METHODS];
  }
  if (input.partnerEmail) {
    payload.customer.email = input.partnerEmail;
  }
  if (input.partnerPhone) {
    payload.customer.mobile_number = input.partnerPhone.replace(/[^\d+]/g, '');
  }
  if (!isValidation && input.tokenize && input.paymentMethodCode === 'card') {
    payload.allow_save_payment_method = 'FORCED';
    payload.channel_properties = {
      cards: { card_on_file_type: 'CUSTOMER_UNSCHEDULED' },
    };
  }
  return payload;
}

/** The session id to save as the provider reference: `payment_session_id` or `id` (:110-115). */
export function getSessionProviderReference(
  sessionData: XenditPayload | null | undefined,
): string | null {
  const reference = sessionData?.payment_session_id || sessionData?.id;
  return typeof reference === 'string' && reference ? reference : null;
}

export interface SessionRenderingValues {
  readonly apiUrl: string | null;
  readonly httpMethod: 'get';
}

/** _get_specific_rendering_values (94-119): the hosted payment link to redirect to. */
export function getSessionRenderingValues(
  sessionData: XenditPayload | null | undefined,
): SessionRenderingValues {
  const apiUrl = sessionData?.payment_link_url;
  return {
    apiUrl: typeof apiUrl === 'string' ? apiUrl : null,
    httpMethod: 'get',
  };
}

/** _xendit_get_return_url (153-160): the controller return route on the provider base URL. */
export function getReturnUrl(baseUrl: string): string {
  return urlJoin(baseUrl, XENDIT_RETURN_URL);
}
