// Pure port of payment_mercado_pago/payment_provider.py model decisions.
//
// Source: odoo-old/addons/payment_mercado_pago/models/payment_provider.py
// (Odoo 20 @ 67611077d3ee). Recordsets, ORM computes/inverses/constraints,
// the HTTP request, the currency search and the OAuth exchange stay with the
// caller: these functions take plain values and return the decision Odoo
// would take, or the message it would raise.

import {
  COUNTRY_LOCALES,
  CURRENCY_MAPPING,
  DEFAULT_PAYMENT_METHOD_CODES,
  OAUTH_RETURN_ROUTE,
  isSupportedCountry,
} from './const';
import { joinUrl, urlencode } from './urls';

/**
 * _compute_feature_support_fields (:54-57): Mercado Pago supports
 * tokenization. Other providers keep the super() value.
 */
export function supportsTokenization(code: string): boolean {
  return code === 'mercado_pago';
}

/**
 * _inverse_mercado_pago_account_country_id (:59-70): the currency code that
 * matches the account country. Undefined models Odoo finding no currency.
 */
export function accountCountryCurrency(countryCode: string | null | undefined): string | undefined {
  return countryCode ? CURRENCY_MAPPING[countryCode] : undefined;
}

export interface CurrencyConstraintValues {
  readonly accountCountryCode: string | null;
  readonly availableCurrencyNames: readonly string[];
}

/**
 * _check_currency_is_supported (:74-89): the message Odoo raises, or null.
 * The constraint only applies to Mercado Pago providers and skips providers
 * without an account country. Odoo reads `.name` on a single record, so a
 * non-singleton or a mismatching currency fails.
 */
export function checkCurrencyIsSupported(values: CurrencyConstraintValues): string | null {
  if (!values.accountCountryCode) return null;
  const accountCurrency = CURRENCY_MAPPING[values.accountCountryCode];
  const [onlyName] = values.availableCurrencyNames;
  const supported = values.availableCurrencyNames.length === 1 && onlyName === accountCurrency;
  if (supported) return null;
  return `Only the currency ${accountCurrency ?? 'None'} is available for this account.`;
}

export interface TokenizationConstraintValues {
  readonly code: string;
  readonly allowTokenization: boolean;
  readonly publicKey: string | null;
}

/**
 * _check_mercado_pago_credentials_are_set_before_allowing_tokenization
 * (:96-106): the message Odoo raises, or null. The recordset loop is the
 * caller's.
 */
export function checkCredentialsBeforeTokenization(
  values: TokenizationConstraintValues,
): string | null {
  if (values.code === 'mercado_pago' && values.allowTokenization && !values.publicKey) {
    return 'Connect your account before enabling tokenization.';
  }
  return null;
}

export interface LiveChangeValues {
  readonly code: string;
  readonly isLive: boolean;
  readonly newIsLive: boolean;
  readonly accessToken: string | null;
  /** Whether the same write also sets mercado_pago_access_token. */
  readonly writesAccessToken: boolean;
}

/**
 * write (:110-128): whether switching is_live is refused. A connected
 * Mercado Pago account cannot move between test and live mode unless the
 * write also provides new credentials.
 */
export function isLiveChangeBlocked(values: LiveChangeValues): boolean {
  return (
    values.code === 'mercado_pago' &&
    !values.writesAccessToken &&
    values.isLive !== values.newIsLive &&
    Boolean(values.accessToken)
  );
}

/**
 * _get_default_payment_method_codes (:130-135): the codes to activate, or
 * null when the caller must use the super() implementation.
 */
export function defaultPaymentMethodCodes(code: string): readonly string[] | null {
  return code === 'mercado_pago' ? DEFAULT_PAYMENT_METHOD_CODES : null;
}

export interface OnboardingCheckValues {
  readonly companyCountryCode: string | null;
  readonly accountCountryCode: string | null;
}

/**
 * action_start_onboarding (:154-167): the message Odoo raises, or null when
 * the OAuth URL can be built.
 */
export function checkOnboardingAllowed(values: OnboardingCheckValues): string | null {
  if (!isSupportedCountry(values.companyCountryCode)) {
    return 'Mercado Pago is not available in your country; please use another payment provider.';
  }
  if (!values.accountCountryCode) {
    return 'Set the account country before connecting the account.';
  }
  return null;
}

export interface OnboardingUrlValues {
  readonly baseUrl: string;
  readonly providerId: number;
  readonly csrfToken: string;
  readonly accountCountryCode: string;
  readonly isLive: boolean;
}

/**
 * action_start_onboarding (:169-178): the proxy authorize URL. The return
 * URL parameters are encoded in the URL rather than in the OAuth `state`
 * because Mercado Pago does not JSON-decode that parameter.
 */
export function buildOnboardingUrl(values: OnboardingUrlValues): string {
  const returnUrl = joinUrl(values.baseUrl, OAUTH_RETURN_ROUTE);
  const returnUrlParams = urlencode({
    provider_id: values.providerId,
    csrf_token: values.csrfToken,
  });
  const proxyUrlParams = urlencode({
    return_url: `${returnUrl}?${returnUrlParams}`,
    account_country_code: values.accountCountryCode.toLowerCase(),
    is_live: values.isLive,
  });
  return `${joinUrl('https://mercadopago.api.odoo.com/api/mercado_pago/', '1/authorize')}?${proxyUrlParams}`;
}

export interface OnboardingAction {
  readonly type: 'ir.actions.act_url';
  readonly url: string;
  readonly target: 'self';
}

/** action_start_onboarding (:179-183): the action dict Odoo returns. */
export function onboardingAction(url: string): OnboardingAction {
  return { type: 'ir.actions.act_url', url, target: 'self' };
}

export interface ResetValues {
  readonly is_live: false;
  readonly mercado_pago_access_token: null;
  readonly mercado_pago_access_token_expiry: null;
  readonly mercado_pago_public_key: null;
  readonly mercado_pago_refresh_token: null;
  readonly allow_tokenization: false;
}

/** _get_reset_values (:185-197): the credentials cleared on disconnect. */
export function resetValues(): ResetValues {
  return {
    is_live: false,
    mercado_pago_access_token: null,
    mercado_pago_access_token_expiry: null,
    mercado_pago_public_key: null,
    mercado_pago_refresh_token: null,
    allow_tokenization: false, // The account must be connected to allow tokenization.
  };
}

/** The report reason key the payment addon maps to its translated message. */
export const VALIDATION_NOT_SUPPORTED_REASON = 'validation_not_supported';

export interface ProviderLike {
  readonly code: string;
}

export interface ProviderPartition<T extends ProviderLike> {
  readonly kept: T[];
  readonly removed: T[];
}

/**
 * _find_available_providers (:201-218): validation operations exclude
 * Mercado Pago providers. The caller adds the removed providers to the
 * availability report with available=false and the reason above.
 */
export function partitionProvidersForValidation<T extends ProviderLike>(
  providers: readonly T[],
): ProviderPartition<T> {
  const kept: T[] = [];
  const removed: T[] = [];
  for (const provider of providers) {
    (provider.code === 'mercado_pago' ? removed : kept).push(provider);
  }
  return { kept, removed };
}

export interface InlineFormValuesInput {
  readonly email: string | null;
  readonly publicKey: string | null;
  readonly locale: string;
}

/**
 * _mercado_pago_get_inline_form_values (:220-237): the JSON stored in the
 * payment radio's data attribute. Odoo's json.dumps and JSON.stringify agree
 * on null and key order; the whitespace between items differs and does not
 * matter to the JavaScript that parses it.
 */
export function inlineFormValues(values: InlineFormValuesInput): string {
  return JSON.stringify({
    email: values.email,
    public_key: values.publicKey,
    locale: values.locale,
  });
}

export interface LocaleValues {
  readonly lang: string | null;
  readonly companyCountryCode: string | null;
}

/**
 * _mercado_pago_get_locale (:239-253): the locale of the website language's
 * country, with es_419 (which carries no country) resolved through the
 * company's country, and en-US when nothing matches.
 */
export function mercadoPagoLocale(values: LocaleValues): string {
  const lang = values.lang ?? '';
  const countryCode =
    lang === 'es_419' ? values.companyCountryCode : (lang.split('_').at(-1) ?? '');
  return (countryCode ? COUNTRY_LOCALES[countryCode] : undefined) ?? 'en-US';
}
