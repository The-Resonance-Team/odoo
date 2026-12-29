// Pure decisions of payment_razorpay's payment.provider extensions.
// Source: addons/payment_razorpay/models/payment_provider.py:58-302 (Odoo 20
// @ 67611077d3ee). Recordsets, API requests, the CSRF token and the request
// context stay with the caller; these functions decide what Odoo would do.
import {
  DEFAULT_PAYMENT_METHOD_CODES,
  HANDLED_WEBHOOK_EVENTS,
  OAUTH_SUPPORTED_COUNTRY_CODES,
  OAUTH_URL,
  SUPPORTED_CURRENCIES,
} from './const';
import { urlEncode, urlJoin } from './url';

export interface RazorpayFeatureSupport {
  readonly support_manual_capture: 'full_only';
  readonly support_refund: 'partial';
  readonly support_tokenization: true;
}

/** `_compute_feature_support_fields` (payment_provider.py:58-65) for Razorpay. */
export function razorpayFeatureSupport(): RazorpayFeatureSupport {
  return {
    support_manual_capture: 'full_only',
    support_refund: 'partial',
    support_tokenization: true,
  };
}

/** `_get_supported_currencies` (payment_provider.py:67-74): the Razorpay filter. */
export function isSupportedCurrency(currencyCode: string): boolean {
  return SUPPORTED_CURRENCIES.includes(currencyCode);
}

/** `_compute_razorpay_is_oauth_supported` (payment_provider.py:76-85). */
export function isOauthSupported(countryCode: string | null | undefined): boolean {
  return countryCode != null && OAUTH_SUPPORTED_COUNTRY_CODES.includes(countryCode);
}

export type CredentialsError = 'oauthRequired' | 'credentialsRequired';

export interface CredentialsCheckInput {
  readonly isRazorpay: boolean;
  readonly isLive: boolean;
  readonly accountId: string | null;
  readonly keyId: string | null;
  readonly keySecret: string | null;
  readonly oauthSupported: boolean;
}

/**
 * `_check_razorpay_credentials_are_set_if_live` (payment_provider.py:87-111):
 * a live Razorpay provider needs an account id, or a key id and secret. Returns
 * null when Odoo would not raise.
 */
export function checkCredentials(input: CredentialsCheckInput): CredentialsError | null {
  if (!input.isRazorpay || !input.isLive) return null;
  if (input.accountId) return null;
  if (input.keyId && input.keySecret) return null;
  return input.oauthSupported ? 'oauthRequired' : 'credentialsRequired';
}

/** The ValidationError message Odoo raises for each credentials error. */
export function credentialsErrorMessage(error: CredentialsError): string {
  if (error === 'oauthRequired') {
    return (
      "Razorpay credentials are missing. Please set the state back to 'Disabled' and " +
      'click the "Connect" button to set up your account.'
    );
  }
  return 'Razorpay credentials are missing. Please fill them to set up your account.';
}

/** `_get_default_payment_method_codes` (payment_provider.py:113-119). */
export function getDefaultPaymentMethodCodes(): ReadonlySet<string> {
  return DEFAULT_PAYMENT_METHOD_CODES;
}

/** RazorpayController.OAUTH_RETURN_URL (controllers/onboarding.py:17). */
export const OAUTH_RETURN_URL = '/payment/razorpay/oauth/return';

export type OnboardingPlan =
  | { readonly kind: 'delegate' }
  | {
      readonly kind: 'redirectWarning';
      readonly message: string;
      readonly actionXmlId: string;
      readonly buttonText: string;
    }
  | { readonly kind: 'actUrl'; readonly url: string; readonly target: 'self' };

export interface OnboardingInput {
  readonly isRazorpay: boolean;
  readonly companyCurrencyName: string;
  readonly baseUrl: string;
  readonly providerId: number;
  readonly csrfToken: string;
}

/**
 * `action_start_onboarding` (payment_provider.py:122-155): the currency guard
 * (RedirectWarning) or the OAuth authorization URL action.
 */
export function onboardingPlan(input: OnboardingInput): OnboardingPlan {
  if (!input.isRazorpay) return { kind: 'delegate' };
  if (!isSupportedCurrency(input.companyCurrencyName)) {
    return {
      kind: 'redirectWarning',
      message: 'Razorpay is not available in your country; please use another payment provider.',
      actionXmlId: 'payment.action_payment_provider',
      buttonText: 'Other Payment Providers',
    };
  }
  return {
    kind: 'actUrl',
    url: authorizationUrl({
      baseUrl: input.baseUrl,
      providerId: input.providerId,
      csrfToken: input.csrfToken,
    }),
    target: 'self',
  };
}

/**
 * The authorization URL from `action_start_onboarding`: OAUTH_URL + '1/authorize'
 * with return_url, provider_id and csrf_token in that order.
 */
export function authorizationUrl(input: {
  readonly baseUrl: string;
  readonly providerId: number;
  readonly csrfToken: string;
}): string {
  const params = urlEncode({
    return_url: urlJoin(input.baseUrl, OAUTH_RETURN_URL),
    provider_id: input.providerId,
    csrf_token: input.csrfToken,
  });
  return `${OAUTH_URL}1/authorize?${params}`;
}

export interface ResetValues {
  readonly razorpay_account_id: null;
  readonly razorpay_public_token: null;
  readonly razorpay_refresh_token: null;
  readonly razorpay_access_token: null;
  readonly razorpay_access_token_expiry: null;
  readonly razorpay_webhook_secret: null;
}

/** `_get_reset_values` (payment_provider.py:157-169). */
export function getResetValues(): ResetValues {
  return {
    razorpay_account_id: null,
    razorpay_public_token: null,
    razorpay_refresh_token: null,
    razorpay_access_token: null,
    razorpay_access_token_expiry: null,
    razorpay_webhook_secret: null,
  };
}

/** `uuid.uuid4().hex` without the random generation: 32 hex chars, no dashes. */
export function webhookSecretFromUuid(uuid: string): string {
  return uuid.replaceAll('-', '');
}

export interface WebhookPayload {
  readonly url: string;
  readonly alert_email: string | null;
  readonly secret: string;
  readonly events: readonly string[];
}

/**
 * The payload of `action_razorpay_create_webhook` (payment_provider.py:171-203).
 * `secret` is `webhookSecretFromUuid(uuid)`, generated by the caller.
 */
export function webhookPayload(input: {
  readonly baseUrl: string;
  readonly alertEmail: string | null;
  readonly secret: string;
}): WebhookPayload {
  return {
    url: urlJoin(input.baseUrl, '/payment/razorpay/webhook'),
    alert_email: input.alertEmail,
    secret: input.secret,
    events: HANDLED_WEBHOOK_EVENTS,
  };
}

/** `_get_validation_amount` (payment_provider.py:205-215): 1.0 for Razorpay. */
export function getValidationAmount(): number {
  return 1.0;
}

export interface RefreshAccessTokenResponse {
  readonly access_token?: string | null;
  readonly expires_in: number | string;
  readonly public_token: string;
  readonly refresh_token: string;
}

export interface RefreshAccessTokenValues {
  readonly razorpay_public_token: string;
  readonly razorpay_refresh_token: string;
  readonly razorpay_access_token: string;
  readonly razorpay_access_token_expiry: Date;
}

/**
 * The write values of `_razorpay_refresh_access_token` (payment_provider.py:
 * 243-265), or null when the response has no access token. The API request
 * itself is a Gap.
 */
export function refreshAccessTokenValues(
  response: RefreshAccessTokenResponse,
  now: Date,
): RefreshAccessTokenValues | null {
  if (!response.access_token) return null;
  const seconds = Number(response.expires_in);
  return {
    razorpay_public_token: response.public_token,
    razorpay_refresh_token: response.refresh_token,
    razorpay_access_token: response.access_token,
    razorpay_access_token_expiry: new Date(now.getTime() + seconds * 1000),
  };
}
