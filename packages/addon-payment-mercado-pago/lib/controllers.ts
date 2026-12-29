// Pure decisions of payment_mercado_pago's controllers
// (controllers/payment.py and controllers/onboarding.py, Odoo 20 @
// 67611077d3ee). HTTP routing, transactions, logging, rendering and the API
// calls stay with the caller.

import type { PaymentRequestPayload } from './transaction-payloads';
import { accessTokenExpiry } from './provider-requests';
import { toFloat } from './values';

// --- controllers/payment.py -------------------------------------------------

export interface DirectPaymentValues {
  readonly transactionAmount: number | string;
  readonly token: string;
  readonly installments: number | string;
  readonly paymentMethodBrand: string;
  readonly issuerId: string | number;
}

export interface DirectPaymentPayload extends PaymentRequestPayload {
  transaction_amount: number;
  token: string;
  installments: number | string;
  payment_method_id: string;
  issuer_id: string | number;
}

/**
 * mercado_pago_payment (:39-46): the payment request payload completed with
 * the brick's form values.
 */
export function directPaymentPayload(
  payload: PaymentRequestPayload,
  values: DirectPaymentValues,
): DirectPaymentPayload {
  return {
    ...payload,
    transaction_amount: toFloat(values.transactionAmount),
    token: values.token,
    installments: values.installments,
    payment_method_id: values.paymentMethodBrand,
    issuer_id: values.issuerId,
  };
}

/** mercado_pago_return_from_checkout (:62-65): a "null" payment id is a cancellation. */
export function shouldProcessRedirect(data: { readonly payment_id?: string | null }): boolean {
  return data.payment_id !== 'null';
}

/** The decoded webhook notification (data plus an optional action). */
export interface WebhookNotification {
  readonly action?: string | null;
  readonly data?: { readonly id?: unknown } | null;
}

/** The actions the webhook processes; IPNs carry no action (payment.py:88-93). */
export const WEBHOOK_PROCESSED_ACTIONS = ['payment.created', 'payment.updated'] as const;

/** mercado_pago_webhook (:93): only payment created/updated notifications are processed. */
export function shouldProcessWebhook(data: WebhookNotification): boolean {
  return (WEBHOOK_PROCESSED_ACTIONS as readonly (string | null | undefined)[]).includes(
    data.action,
  );
}

export interface WebhookProcessingData {
  readonly external_reference: string;
  readonly payment_id: unknown;
}

/**
 * mercado_pago_webhook (:94-97): the data forwarded to verification, using
 * the URL reference as external_reference like the redirect data.
 */
export function webhookProcessingData(
  reference: string,
  data: WebhookNotification,
): WebhookProcessingData {
  return { external_reference: reference, payment_id: data.data?.id };
}

/**
 * _verify_and_process (:120-122): a verified payment whose external
 * reference differs from the transaction's is forbidden, not recorded.
 */
export function verifiedReferenceMatches(
  transactionReference: string,
  verifiedData: { readonly external_reference?: string | null },
): boolean {
  return transactionReference === verifiedData.external_reference;
}

// --- controllers/onboarding.py ---------------------------------------------

export interface AuthorizationProxyPayload {
  readonly authorization_code: string;
  readonly account_country_code: string;
  readonly is_live: boolean;
}

export interface AuthorizationReturnValues {
  readonly providerId: number;
  /** Null when no provider matches the id. */
  readonly providerCode: string | null;
  readonly csrfValid: boolean;
  /** Null when the user cancelled the authorization. */
  readonly authorizationCode: string | null;
  readonly accountCountryCode: string;
  readonly isLive: boolean;
  /** `payment.action_payment_provider` id, used to build the redirect. */
  readonly providerActionId: number;
}

export type AuthorizationReturnPlan =
  | { readonly kind: 'invalid-provider' }
  | { readonly kind: 'forbidden' }
  | { readonly kind: 'redirect'; readonly redirectUrl: string }
  | {
      readonly kind: 'exchange';
      readonly redirectUrl: string;
      readonly proxyPayload: AuthorizationProxyPayload;
    };

/**
 * mercado_pago_return_from_authorization (:32-57): the next step after the
 * OAuth redirect. Provider lookup, CSRF validation and the authorization
 * code are inputs; the proxy exchange is the caller's request.
 */
export function planAuthorizationReturn(
  values: AuthorizationReturnValues,
): AuthorizationReturnPlan {
  const redirectUrl = `/odoo/action-${values.providerActionId}/${values.providerId}`;
  if (values.providerCode !== 'mercado_pago') return { kind: 'invalid-provider' };
  if (!values.csrfValid) return { kind: 'forbidden' };
  if (!values.authorizationCode) return { kind: 'redirect', redirectUrl };
  return {
    kind: 'exchange',
    redirectUrl,
    proxyPayload: {
      authorization_code: values.authorizationCode,
      account_country_code: values.accountCountryCode.toLowerCase(),
      is_live: values.isLive,
    },
  };
}

export interface AuthorizationResponse {
  readonly access_token: string;
  readonly refresh_token: string;
  readonly public_key: string;
  readonly expires_in: number | string;
}

/** mercado_pago_return_from_authorization (:69-81): the provider values written. */
export function authorizationWriteValues(
  response: AuthorizationResponse,
  now: number,
): {
  mercado_pago_access_token: string;
  mercado_pago_refresh_token: string;
  mercado_pago_access_token_expiry: number;
  mercado_pago_public_key: string;
  allow_tokenization: true;
} {
  return {
    mercado_pago_access_token: response.access_token,
    mercado_pago_refresh_token: response.refresh_token,
    mercado_pago_access_token_expiry: accessTokenExpiry(now, response.expires_in),
    mercado_pago_public_key: response.public_key,
    allow_tokenization: true,
  };
}
