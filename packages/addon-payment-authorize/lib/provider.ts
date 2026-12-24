// Pure decisions of the Authorize.Net payment provider.
// Source: odoo-old/addons/payment_authorize/models/payment_provider.py
//   code selection :23-25
//   authorize fields :26-55
//   _limit_available_currency_ids :61-69
//   _compute_feature_support_fields :70-80
//   _get_default_payment_method_codes :81-89
//   action_update_merchant_details :90-113
//   action_authorize_create_webhook :114-156
//   _get_validation_amount :157-168
//   _authorize_get_inline_form_values :169-185
//   _build_request_url :186-194
//   _build_request_auth :195-200
// The ORM fields, the record writes and the notification action stay in the
// caller.

import { asArray, asObject, type JsonObject } from './api';
import { DEFAULT_PAYMENT_METHOD_CODES, HANDLED_WEBHOOK_EVENTS, WEBHOOK_ROUTE } from './config';
import { PaymentAuthorizeError } from './errors';

/** The provider code this addon handles (payment_provider.py:23-25). */
export const AUTHORIZE_PROVIDER_CODE = 'authorize';

/** The validation amount Authorize accepts (payment_provider.py:157-168). */
export const AUTHORIZE_VALIDATION_AMOUNT = 0.01;

/**
 * `_limit_available_currency_ids` (:61-69): one Authorize.Net account supports
 * one currency only.
 */
export function checkSingleCurrency(currencyIds: readonly unknown[]): void {
  if (currencyIds.length > 1) {
    throw new PaymentAuthorizeError(
      'invalid-currency-count',
      'Only one currency can be selected by Authorize.Net account.',
    );
  }
}

/** The feature support fields Authorize forces (:70-80). */
export interface FeatureSupportFields {
  readonly support_manual_capture: 'full_only';
  readonly support_refund: 'full_only';
  readonly support_tokenization: true;
}

/** `_compute_feature_support_fields` (:70-80); null for another provider. */
export function featureSupportFields(providerCode: string): FeatureSupportFields | null {
  if (providerCode !== AUTHORIZE_PROVIDER_CODE) {
    return null;
  }
  return {
    support_manual_capture: 'full_only',
    support_refund: 'full_only',
    support_tokenization: true,
  };
}

/** `_get_default_payment_method_codes` (:81-89). */
export function defaultPaymentMethodCodes(
  providerCode: string,
  fallback: ReadonlySet<string>,
): ReadonlySet<string> {
  return providerCode === AUTHORIZE_PROVIDER_CODE ? DEFAULT_PAYMENT_METHOD_CODES : fallback;
}

/** `_get_validation_amount` (:157-168). */
export function validationAmount(providerCode: string, fallback: number): number {
  return providerCode === AUTHORIZE_PROVIDER_CODE ? AUTHORIZE_VALIDATION_AMOUNT : fallback;
}

/** The inline form values (:169-185). */
export interface InlineFormValues {
  readonly isLive: boolean;
  readonly loginId: string | null;
  readonly clientKey: string | null;
}

/**
 * `_authorize_get_inline_form_values` (:169-185): the JSON serialization the
 * template reads. JavaScript's JSON has no spaces after the separators;
 * Odoo's json.dumps does. The consumer parses it, so the value is equivalent.
 */
export function inlineFormValuesJson(values: InlineFormValues): string {
  return JSON.stringify({
    is_live: values.isLive,
    login_id: values.loginId,
    client_key: values.clientKey,
  });
}

/** The REST API hosts `_build_request_url` selects between (:186-194). */
export const REST_API_BASE_URLS = {
  live: 'https://api.authorize.net',
  test: 'https://apitest.authorize.net',
} as const;

/** `_build_request_url` (:186-194): the REST host depends on the provider mode. */
export function restApiBaseUrl(isLive: boolean): string {
  return isLive ? REST_API_BASE_URLS.live : REST_API_BASE_URLS.test;
}

/** `_build_request_auth` (:195-200): HTTP Basic Auth credentials. */
export function restRequestAuth(login: string, transactionKey: string): readonly [string, string] {
  return [login, transactionKey];
}

/**
 * Join the trusted webhook route onto the base URL like `odoo.tools.urls.urljoin`
 * (odoo/tools/urls.py): keep the base scheme and host, append the route path,
 * collapse repeated slashes and refuse dot segments. The route is a constant,
 * so only the base URL can be malformed.
 */
export function joinWebhookUrl(baseUrl: string, route: string = WEBHOOK_ROUTE): string {
  const base = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]+)([^?#]*)/i.exec(baseUrl);
  if (!base) {
    throw new PaymentAuthorizeError('invalid-base-url', 'Base URL must be absolute.');
  }
  const [, scheme, host, path] = base;
  const routePath = route
    .replace(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]+/i, '')
    .split(/[?#]/)[0]
    .replace(/^\/+/, '');
  const joined = `${path}/${routePath}`.replace(/\/+/g, '/');
  if (/(^|\/)\.\.?(\/|$)/.test(joined)) {
    throw new PaymentAuthorizeError('invalid-base-url', 'Dot segments are not allowed.');
  }
  return `${scheme}://${host}${joined}`;
}

/**
 * `action_authorize_create_webhook` (:114-156): Authorize allows only letters,
 * numbers and underscores in a webhook name, so the company name is NFKD
 * normalized, stripped to ASCII, cleaned and padded to three characters.
 */
export function webhookName(companyName: string): string {
  const ascii = [...companyName.normalize('NFKD')]
    .filter((character) => character.charCodeAt(0) < 128)
    .join('');
  const cleaned = ascii.replace(/[^A-Za-z0-9_]/g, '');
  return cleaned.padEnd(3, '_');
}

/** `action_authorize_create_webhook` (:144): the created webhook id. */
export function webhookIdFromResponse(response: JsonObject | null | undefined): string | null {
  return response?.webhookId == null ? null : String(response.webhookId);
}

/** The webhook creation payload (:114-156). */
export interface WebhookPayload {
  readonly name: string;
  readonly url: string;
  readonly eventTypes: string[];
  readonly status: 'active';
}

/**
 * The webhook body. Odoo sends `list(HANDLED_WEBHOOK_EVENTS)`, a set, so its
 * order is not guaranteed; the port keeps the mapping's declaration order.
 */
export function buildWebhookPayload(companyName: string, baseUrl: string): WebhookPayload {
  return {
    name: webhookName(companyName),
    url: joinWebhookUrl(baseUrl),
    eventTypes: [...HANDLED_WEBHOOK_EVENTS],
    status: 'active',
  };
}

/** The merchant details values `action_update_merchant_details` writes (:90-113). */
export interface MerchantDetailsValues {
  readonly currencyNames: string[];
  readonly clientKey: string | null;
}

/**
 * The merchant details response mapped to the values Odoo stores: the
 * currencies matched by name and the public client key. The recordset search
 * (and its order) is the caller's; the response order is kept here.
 */
export function merchantDetailsValues(
  response: JsonObject | null | undefined,
  availableCurrencyNames: readonly string[],
): MerchantDetailsValues {
  const currencies = asArray(response?.currencies).map((currency) => String(currency));
  return {
    currencyNames: currencies.filter((name) => availableCurrencyNames.includes(name)),
    clientKey: response?.publicClientKey == null ? null : String(response.publicClientKey),
  };
}

/** `UserError` message for a failed authentication (:99-100). */
export function authenticationErrorMessage(response: JsonObject | null | undefined): string | null {
  const errMsg = asObject(response)?.errMsg;
  return errMsg ? `Failed to authenticate.\n${String(errMsg)}` : null;
}

/** `UserError` message for failed merchant details (:105-107). */
export function merchantDetailsErrorMessage(
  response: JsonObject | null | undefined,
): string | null {
  const errMsg = asObject(response)?.errMsg;
  return errMsg ? `Could not fetch merchant details:\n${String(errMsg)}` : null;
}

/** The merchant details action as a plan: an error message or the values to write. */
export interface MerchantDetailsPlan {
  readonly error: string | null;
  readonly values: MerchantDetailsValues | null;
}

/** `action_update_merchant_details` (:90-113), without the API and the write. */
export function planMerchantDetailsUpdate(input: {
  readonly authenticateResponse: JsonObject | null | undefined;
  readonly merchantDetailsResponse: JsonObject | null | undefined;
  readonly availableCurrencyNames: readonly string[];
}): MerchantDetailsPlan {
  const authenticationError = authenticationErrorMessage(input.authenticateResponse);
  if (authenticationError) {
    return { error: authenticationError, values: null };
  }
  const detailsError = merchantDetailsErrorMessage(input.merchantDetailsResponse);
  if (detailsError) {
    return { error: detailsError, values: null };
  }
  return {
    error: null,
    values: merchantDetailsValues(input.merchantDetailsResponse, input.availableCurrencyNames),
  };
}
