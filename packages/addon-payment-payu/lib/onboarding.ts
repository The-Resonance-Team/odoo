// Pure ports of the payment_payu onboarding and provider-setup helpers.
// Sources (pinned 67611077d3ee):
//   payment_provider.py:62-91  action_start_onboarding
//   controllers/onboarding.py:25-84  payu_return_from_authorization
// HTTP routing, CSRF validation, the ORM browse/write and the template render
// stay with the caller.
import {
  PAYU_OAUTH_RETURN_ROUTE,
  PAYU_OAUTH_URL,
  PAYU_PROVIDER_CODE,
  PAYU_SUPPORTED_CURRENCIES,
} from './constants';
import { joinUrl } from './urls';

/** urllib.parse.quote_plus: letters, digits and _.-~ kept, space as '+'. */
function quotePlus(value: string): string {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** urllib.parse.urlencode for a flat, ordered list of pairs. */
function urlEncode(params: ReadonlyArray<readonly [string, string]>): string {
  return params.map(([key, value]) => `${quotePlus(key)}=${quotePlus(value)}`).join('&');
}

export interface PayuOnboardingUrlValues {
  readonly providerId: number;
  /** request.csrf_token(), supplied by the caller. */
  readonly csrfToken: string;
  readonly baseUrl: string;
}

/**
 * The OAuth authorization URL of `action_start_onboarding`
 * (payment_provider.py:85-91). The returned action dict
 * ({type: 'ir.actions.act_url', target: 'self'}) is the caller's.
 */
export function buildPayuOnboardingUrl(values: PayuOnboardingUrlValues): string {
  const params = urlEncode([
    ['provider_id', String(values.providerId)],
    ['csrf_token', values.csrfToken],
    ['return_url', joinUrl(values.baseUrl, PAYU_OAUTH_RETURN_ROUTE)],
  ]);
  return `${PAYU_OAUTH_URL}/authorize?${params}`;
}

/**
 * The currency guard of `action_start_onboarding` (payment_provider.py:76-83):
 * null when the company currency is supported, otherwise the reason for the
 * RedirectWarning the caller raises.
 */
export function checkPayuOnboardingCurrency(currencyName: string): 'unsupported-currency' | null {
  return (PAYU_SUPPORTED_CURRENCIES as readonly string[]).includes(currencyName)
    ? null
    : 'unsupported-currency';
}

export interface PayuAuthorizationReturn {
  readonly merchantId: string | null;
  readonly authorizationCode: string | null;
  readonly providerId: number;
  readonly csrfToken: string;
}

/** int() of a form value; invalid input throws like Python's ValueError. */
function toInt(value: string): number {
  const text = value.trim();
  const parsed = Number(text);
  if (text === '' || !Number.isInteger(parsed)) {
    throw new Error(`invalid literal for int(): '${value}'`);
  }
  return parsed;
}

/**
 * The data extraction of `payu_return_from_authorization`
 * (onboarding.py:37-40). provider_id and csrf_token are required: Odoo
 * indexes the dict and raises KeyError when they are missing, and int()
 * rejects a non-numeric provider id.
 */
export function parsePayuAuthorizationReturn(
  data: Readonly<Record<string, string | null | undefined>>,
): PayuAuthorizationReturn {
  const providerId = data.provider_id;
  const csrfToken = data.csrf_token;
  if (providerId === null || providerId === undefined) {
    throw new Error('provider_id is required');
  }
  if (csrfToken === null || csrfToken === undefined) {
    throw new Error('csrf_token is required');
  }
  return {
    merchantId: data.merchant_id ?? null,
    authorizationCode: data.auth_code ?? null,
    providerId: toInt(providerId),
    csrfToken,
  };
}

/**
 * onboarding.py:41-45: the browsed provider must exist and have the PayU
 * code. Returns the reason for the ValidationError, or null.
 */
export function checkPayuOnboardingProvider(provider: {
  readonly exists: boolean;
  readonly code: string | null;
}): 'provider-not-found' | null {
  return !provider.exists || provider.code !== PAYU_PROVIDER_CODE ? 'provider-not-found' : null;
}

/** onboarding.py:52-53: backend URL of the PayU provider form. */
export function buildPayuProviderRedirectUrl(actionId: number, providerId: number): string {
  return `/odoo/action-${actionId}/${providerId}`;
}

/** onboarding.py:58-61: body of the proxy /get_access_token request. */
export function buildPayuAccessTokenPayload(authorizationCode: string): {
  readonly authorization_code: string;
  readonly redirect_uri: string;
} {
  return {
    authorization_code: authorizationCode,
    redirect_uri: `${PAYU_OAUTH_URL}/redirect`,
  };
}

/** onboarding.py:67-69: partner API endpoint for a merchant's credentials. */
export function buildPayuCredentialEndpoint(merchantId: string): string {
  return `/api/v1/merchants/${merchantId}/credential`;
}

export interface PayuOAuthCredentials {
  readonly keyId: string | null;
  readonly merchantSalt: string | null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * onboarding.py:75: `data.credentials` of the partner response, with
 * prod_key/prod_salt as the key id and merchant salt. Missing levels give
 * null instead of Python's AttributeError on None.
 */
export function extractPayuOAuthCredentials(
  response: Readonly<Record<string, unknown>>,
): PayuOAuthCredentials {
  const credentials = asRecord(asRecord(response.data).credentials);
  return {
    keyId: typeof credentials.prod_key === 'string' ? credentials.prod_key : null,
    merchantSalt: typeof credentials.prod_salt === 'string' ? credentials.prod_salt : null,
  };
}

/** onboarding.py:76-83: the provider values written after a successful OAuth return. */
export function buildPayuCredentialsWriteValues(credentials: PayuOAuthCredentials): {
  readonly payu_key_id: string | null;
  readonly payu_merchant_salt: string | null;
  readonly is_live: true;
  readonly is_published: true;
} {
  return {
    payu_key_id: credentials.keyId,
    payu_merchant_salt: credentials.merchantSalt,
    is_live: true,
    is_published: true,
  };
}

/** onboarding.py:71-74: context of the authorization_error template. */
export function buildPayuAuthorizationErrorContext(
  errorMessage: string,
  providerUrl: string,
): { readonly error_message: string; readonly provider_url: string } {
  return { error_message: errorMessage, provider_url: providerUrl };
}
