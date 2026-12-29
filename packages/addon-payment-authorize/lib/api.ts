// Pure request and response helpers for the Authorize.Net XML API.
// Source: odoo-old/addons/payment_authorize/models/authorize_request.py
//   AUTH_ERROR_STATUS :29
//   __init__ (endpoint selection) :31-44
//   _make_request :45-76
//   _format_response :77-91
//   create_customer_profile :92-151
//   delete_customer_profile :152-165
// The HTTP post, the logging, the uuid generation and the recordset reads stay
// in the caller.

import { PaymentAuthorizeError } from './errors';

export type JsonObject = Record<string, unknown>;

/** Narrow an unknown value to a plain object (not an array, not null). */
export function asObject(value: unknown): JsonObject | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  return value as JsonObject;
}

/** Odoo's `value or []` for a possibly-missing list. */
export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** The response code Odoo uses for an API-level error (authorize_request.py:29). */
export const AUTH_ERROR_STATUS = '3';

/** The XML API endpoints of `AuthorizeAPI.__init__` (:31-44). */
export const AUTHORIZE_API_URLS = {
  live: 'https://api.authorize.net/xml/v1/request.api',
  test: 'https://apitest.authorize.net/xml/v1/request.api',
} as const;

/** `AuthorizeAPI.__init__` (:31-44): the endpoint depends on the provider mode. */
export function authorizeApiUrl(isLive: boolean): string {
  return isLive ? AUTHORIZE_API_URLS.live : AUTHORIZE_API_URLS.test;
}

/** The merchant credentials the API request embeds. */
export interface AuthorizeCredentials {
  readonly name: string;
  readonly transactionKey: string;
}

/** One API operation and its operation-specific data. */
export interface ApiCall {
  readonly operation: string;
  readonly data: JsonObject | null;
}

/** Build an `ApiCall`; `data` is null for operations that take no payload. */
export function apiCall(operation: string, data: JsonObject | null = null): ApiCall {
  return { operation, data };
}

/**
 * `_make_request` (:45-76): the operation wraps the merchant authentication
 * and the operation data.
 */
export function buildApiRequest(call: ApiCall, credentials: AuthorizeCredentials): JsonObject {
  return {
    [call.operation]: {
      merchantAuthentication: {
        name: credentials.name,
        transactionKey: credentials.transactionKey,
      },
      ...(call.data ?? {}),
    },
  };
}

/** The logged request of `_make_request` (:55): credentials are never logged. */
export function redactApiCall(call: ApiCall): JsonObject {
  return { [call.operation]: call.data ?? {} };
}

/** The `{err_code, err_msg}` dict `_make_request` returns on an API error; camel-cased. */
export interface ApiError {
  readonly errCode: string | null;
  readonly errMsg: string;
}

/**
 * `_make_request` (:63-73): a `resultCode` of `Error` becomes an error dict whose
 * message is the first message text plus any transaction error texts.
 */
export function extractApiError(response: JsonObject | null | undefined): ApiError | null {
  const messages = asObject(response?.messages);
  if (!messages || messages.resultCode !== 'Error') {
    return null;
  }
  const firstMessage = asObject(asArray(messages.message)[0]) ?? {};
  let errMsg = String(firstMessage.text ?? '');
  const transactionErrors = asArray(asObject(response?.transactionResponse)?.errors);
  if (transactionErrors.length > 0) {
    if (errMsg) {
      errMsg += '\n';
    }
    errMsg += transactionErrors.map((error) => String(asObject(error)?.errorText ?? '')).join('\n');
  }
  return { errCode: firstMessage.code == null ? null : String(firstMessage.code), errMsg };
}

/** The payment response dict Odoo reads in `_apply_updates` (payment_transaction.py). */
export interface FormattedApiResponse {
  x_response_code: unknown;
  x_trans_id?: unknown;
  x_type?: string;
  payment_method_code?: unknown;
  x_response_reason_text?: unknown;
}

/**
 * `_format_response` (:77-91): an API error becomes the auth-error response
 * code with the error message; otherwise the transaction response is mapped.
 */
export function formatApiResponse(
  response: JsonObject | null | undefined,
  operation: string,
): FormattedApiResponse {
  // `_make_request` already extracted the error into {err_code, err_msg}; a raw
  // response still carries the messages.
  const directError =
    response && ('errCode' in response || 'errMsg' in response)
      ? {
          errCode: response.errCode == null ? null : String(response.errCode),
          errMsg: String(response.errMsg ?? ''),
        }
      : null;
  const error = directError ?? extractApiError(response);
  if (response && error && (directError === null || directError.errCode)) {
    return { x_response_code: AUTH_ERROR_STATUS, x_response_reason_text: error.errMsg };
  }
  const transactionResponse = asObject(response?.transactionResponse) ?? {};
  return {
    x_response_code: transactionResponse.responseCode ?? null,
    x_trans_id: transactionResponse.transId ?? null,
    x_type: operation,
    payment_method_code: transactionResponse.accountType ?? null,
  };
}

/**
 * `create_customer_profile` (:92-151): `ODOO-<partner id>-<8 hex>` truncated to
 * Authorize's 20-character merchant customer id. The uuid hex is an input so
 * the function stays deterministic.
 */
export function buildMerchantCustomerId(partnerId: number | string, uuidHex: string): string {
  return `ODOO-${partnerId}-${uuidHex.slice(0, 8)}`.slice(0, 20);
}

export interface CreateCustomerProfileInput {
  readonly transactionId: string;
  readonly partnerId: number | string;
  readonly email: string | null | undefined;
  readonly uuidHex: string;
}

/** The `createCustomerProfileFromTransactionRequest` call (create_customer_profile :92-151). */
export function createCustomerProfileCall(input: CreateCustomerProfileInput): ApiCall {
  return apiCall('createCustomerProfileFromTransactionRequest', {
    transId: input.transactionId,
    customer: {
      merchantCustomerId: buildMerchantCustomerId(input.partnerId, input.uuidHex),
      email: input.email || '',
    },
  });
}

/** The ids created by a customer profile response. */
export interface CustomerProfileIds {
  readonly profileId: string;
  readonly paymentProfileId: string;
}

/**
 * `create_customer_profile` (create_customer_profile :92-151): a missing customer profile id means the
 * profile could not be created; the first payment profile id is taken.
 */
export function customerProfileIds(
  response: JsonObject | null | undefined,
): CustomerProfileIds | null {
  const profileId = response?.customerProfileId;
  if (!profileId) {
    return null;
  }
  const paymentProfileId = asArray(response?.customerPaymentProfileIdList)[0];
  if (paymentProfileId == null) {
    return null;
  }
  return { profileId: String(profileId), paymentProfileId: String(paymentProfileId) };
}

/** The `getCustomerPaymentProfileRequest` call (create_customer_profile :92-151). */
export function getCustomerPaymentProfileCall(ids: CustomerProfileIds): ApiCall {
  return apiCall('getCustomerPaymentProfileRequest', {
    customerProfileId: ids.profileId,
    customerPaymentProfileId: ids.paymentProfileId,
  });
}

/**
 * `create_customer_profile` (:92-151): the last four digits of the card number,
 * or of the bank account number when the payment profile is a bank account.
 * Authorize pads the numbers with X's.
 */
export function paymentProfileDetails(response: JsonObject | null | undefined): string {
  const payment = asObject(asObject(response?.paymentProfile)?.payment) ?? {};
  const creditCard = asObject(payment.creditCard);
  const number = creditCard ? creditCard.cardNumber : asObject(payment.bankAccount)?.accountNumber;
  return String(number ?? '').slice(-4);
}

/** A fully created customer profile: ids plus the last four payment digits. */
export interface CustomerProfileValues extends CustomerProfileIds {
  readonly paymentDetails: string;
}

/** Combine the two API responses of `create_customer_profile` (:92-151). */
export function customerProfileValues(
  createResponse: JsonObject | null | undefined,
  paymentProfileResponse: JsonObject | null | undefined,
): CustomerProfileValues | null {
  const ids = customerProfileIds(createResponse);
  if (!ids) {
    return null;
  }
  return { ...ids, paymentDetails: paymentProfileDetails(paymentProfileResponse) };
}

/** The `deleteCustomerProfileRequest` call (:152-165). */
export function deleteCustomerProfileCall(profileId: string): ApiCall {
  return apiCall('deleteCustomerProfileRequest', { customerProfileId: profileId });
}

/** The `getTransactionDetailsRequest` call (:264-277). */
export function transactionDetailsCall(transactionId: string): ApiCall {
  return apiCall('getTransactionDetailsRequest', { transId: transactionId });
}

/** The message Odoo raises when the transaction details cannot be fetched (:264-277). */
export const TRANSACTION_DETAILS_ERROR_MESSAGE = 'Could not retrieve the transaction details.';

/**
 * `get_transaction_details` (:264-277): the transport failure is turned into a
 * ValidationError; the HTTP client is a plain callback here, so the caller
 * decides what counts as a transport failure by rejecting.
 */
export async function requestTransactionDetails<T>(
  transactionId: string,
  fetchTransactionDetails: (call: ApiCall) => Promise<T>,
): Promise<T> {
  try {
    return await fetchTransactionDetails(transactionDetailsCall(transactionId));
  } catch {
    throw new PaymentAuthorizeError(
      'transaction-details-unavailable',
      TRANSACTION_DETAILS_ERROR_MESSAGE,
    );
  }
}

/** The `getMerchantDetailsRequest` call (:363-370). */
export const MERCHANT_DETAILS_CALL: ApiCall = apiCall('getMerchantDetailsRequest');

/** The `authenticateTestRequest` call (:371-377). */
export const AUTHENTICATE_TEST_CALL: ApiCall = apiCall('authenticateTestRequest');
