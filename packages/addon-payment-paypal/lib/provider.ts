// Pure port of payment_paypal/models/payment_provider.py (Odoo 20 @
// 67611077d3ee) decisions and value builders. The ORM record, its fields, the
// API requests and the writes stay with the caller.
import {
  DEFAULT_PAYMENT_METHOD_CODES,
  MERCHANT_WEBHOOK_EVENTS,
  CAPTURE_WEBHOOK_EVENTS,
  CHECKOUT_WEBHOOK_EVENTS,
  SUPPORTED_CURRENCIES,
  VAULTING_CAPABILITY,
  VAULT_WEBHOOK_EVENTS,
  WEBHOOK_ROUTE,
} from './const';
import { joinUrl } from './urls';

/** `_get_supported_currencies` (payment_provider.py:50-56). */
export function filterSupportedCurrencies(
  providerCode: string,
  currencyNames: readonly string[],
): string[] {
  if (providerCode !== 'paypal') return [...currencyNames];
  return currencyNames.filter((name) => SUPPORTED_CURRENCIES.includes(name));
}

/** `_compute_feature_support_fields` (payment_provider.py:58-61). */
export function getFeatureSupportFields(providerCode: string): { support_tokenization?: true } {
  return providerCode === 'paypal' ? { support_tokenization: true } : {};
}

export const PAYPAL_CREDENTIALS_ERROR =
  'PayPal credentials are missing. Please click the "Connect" button or fill them manually to set up your account.';

export interface PaypalCredentialsInput {
  readonly providerCode: string;
  readonly isPublished: boolean;
  readonly clientId: string | null;
  readonly clientSecret: string | null;
  readonly accountId: string | null;
}

/** `_check_paypal_credentials_are_set_if_published` (payment_provider.py:65-80). */
export function getCredentialsError(input: PaypalCredentialsInput): string | null {
  if (input.providerCode !== 'paypal' || !input.isPublished) return null;
  if (!(input.clientId && input.clientSecret && input.accountId)) {
    return PAYPAL_CREDENTIALS_ERROR;
  }
  return null;
}

/** `_get_default_payment_method_codes` (payment_provider.py:84-90). */
export function getDefaultPaymentMethodCodes(
  providerCode: string,
  fallback: ReadonlySet<string>,
): ReadonlySet<string> {
  if (providerCode !== 'paypal') return fallback;
  return DEFAULT_PAYMENT_METHOD_CODES;
}

export interface PaypalOnboardingAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'paypal_onboarding_client_action';
  readonly params: { readonly provider_id: number };
}

/** `action_start_onboarding` (payment_provider.py:94-105); null means super(). */
export function getOnboardingAction(
  providerCode: string,
  providerId: number,
): PaypalOnboardingAction | null {
  if (providerCode !== 'paypal') return null;
  return {
    type: 'ir.actions.client',
    tag: 'paypal_onboarding_client_action',
    params: { provider_id: providerId },
  };
}

export interface PaypalReloadAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'reload';
}

/** `action_reset_credentials` (payment_provider.py:107-117); null means super(). */
export function getResetCredentialsAction(providerCode: string): PaypalReloadAction | null {
  if (providerCode !== 'paypal') return null;
  return { type: 'ir.actions.client', tag: 'reload' };
}

export type PaypalResetValues = Readonly<Record<string, string | boolean | null>>;

/** `_get_reset_values` (payment_provider.py:119-136); null means super(). */
export function getResetValues(providerCode: string): PaypalResetValues | null {
  if (providerCode !== 'paypal') return null;
  return {
    paypal_email_account: null,
    paypal_account_id: null,
    paypal_client_id: null,
    paypal_client_secret: null,
    paypal_webhook_id: null,
    paypal_is_oauth_onboarded: false,
    paypal_seller_nonce: null,
    paypal_payments_receivable: false,
    paypal_email_confirmed: false,
    paypal_access_token: null,
    paypal_access_token_expiry: null,
  };
}

/** The event list `action_paypal_create_webhook` subscribes to. */
export function getWebhookEvents(): string[] {
  return [
    ...CHECKOUT_WEBHOOK_EVENTS,
    ...CAPTURE_WEBHOOK_EVENTS,
    ...VAULT_WEBHOOK_EVENTS,
    ...MERCHANT_WEBHOOK_EVENTS,
  ];
}

export interface PaypalWebhookPayload {
  readonly url: string;
  readonly event_types: { readonly name: string }[];
}

/** `action_paypal_create_webhook` (payment_provider.py:148-162) payload. */
export function buildWebhookPayload(baseUrl: string): PaypalWebhookPayload {
  return {
    url: joinUrl(baseUrl, WEBHOOK_ROUTE),
    event_types: getWebhookEvents().map((name) => ({ name })),
  };
}

export const MISSING_ACCOUNT_ID_ERROR = 'Missing Account ID. Cannot check onboarding status.';

/** `_paypal_update_onboarding_status` guard (payment_provider.py:167-177). */
export function getOnboardingStatusError(accountId: string | null): string | null {
  return accountId ? null : MISSING_ACCOUNT_ID_ERROR;
}

/** The merchant-integration endpoint `_paypal_update_onboarding_status` reads. */
export function getMerchantIntegrationEndpoint(partnerId: string, accountId: string): string {
  return `/v1/customer/partners/${partnerId}/merchant-integrations/${accountId}`;
}

export interface PaypalOnboardingStatusResponse {
  readonly primary_email?: string | null;
  readonly payments_receivable?: boolean | null;
  readonly primary_email_confirmed?: boolean | null;
  readonly capabilities?: readonly {
    readonly name?: string | null;
    readonly status?: string | null;
  }[];
}

export interface PaypalOnboardingStatusValues {
  readonly paypal_email_account: string | null;
  readonly paypal_payments_receivable: boolean | null;
  readonly paypal_email_confirmed: boolean | null;
  readonly allow_tokenization: boolean;
}

/** `any(...)` over the merchant capabilities (payment_provider.py:185-190). */
export function hasVaultingCapability(
  capabilities: readonly { readonly name?: string | null; readonly status?: string | null }[],
): boolean {
  return capabilities.some(
    (capability) => capability.name === VAULTING_CAPABILITY && capability.status === 'ACTIVE',
  );
}

/** The `write` values `_paypal_update_onboarding_status` builds (payment_provider.py:184-193). */
export function getOnboardingStatusValues(
  response: PaypalOnboardingStatusResponse,
): PaypalOnboardingStatusValues {
  return {
    paypal_email_account: response.primary_email ?? null,
    paypal_payments_receivable: response.payments_receivable ?? null,
    paypal_email_confirmed: response.primary_email_confirmed ?? null,
    allow_tokenization: hasVaultingCapability(response.capabilities ?? []),
  };
}

export interface InlineFormValuesInput {
  readonly providerId: number;
  readonly clientId: string | null;
  /** `currency.name`, or null without a currency. */
  readonly currencyName: string | null;
  /** `partner.country_code`; null models an empty partner. */
  readonly partnerCountryCode: string | null;
}

/**
 * `_paypal_get_inline_form_values` (payment_provider.py:195-220): the JSON
 * the payment form reads. Odoo returns False for an absent value; this port
 * keeps null (the repository convention for Odoo False).
 */
export function getInlineFormValues(input: InlineFormValuesInput): string {
  return JSON.stringify({
    provider_id: input.providerId,
    client_id: input.clientId,
    currency_code: input.currencyName,
    country_code: input.partnerCountryCode,
  });
}
