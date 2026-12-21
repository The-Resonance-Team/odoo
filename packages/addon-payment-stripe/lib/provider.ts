// Stripe payment provider decisions.
// Source: Odoo 20 addons/payment_stripe/models/payment_provider.py.

import {
  API_VERSION,
  DEFAULT_PAYMENT_METHOD_CODES,
  HANDLED_WEBHOOK_EVENTS,
  SUPPORTED_COUNTRIES,
  COUNTRY_MAPPING,
} from './const';
import { joinUrl, STRIPE_WEBHOOK_URL } from './urls';

/** The provider feature support fields payment.provider computes. */
export interface FeatureSupport {
  readonly supportExpressCheckout?: boolean | null;
  readonly supportManualCapture?: 'full_only' | 'partial' | null;
  readonly supportRefund?: 'none' | 'full' | 'partial';
  readonly supportTokenization?: boolean | null;
}

/**
 * `_compute_feature_support_fields` (payment_provider.py:46-56): a Stripe provider supports
 * express checkout, full-only manual capture, partial refunds and tokenization.
 */
export function applyStripeFeatureSupport(base: FeatureSupport = {}): FeatureSupport {
  return {
    ...base,
    supportExpressCheckout: true,
    supportManualCapture: 'full_only',
    supportRefund: 'partial',
    supportTokenization: true,
  };
}

/**
 * `_get_default_payment_method_codes` (payment_provider.py:129-135): Stripe activates the
 * card payment method by default. The non-Stripe fallback is caller-supplied.
 */
export function getStripeDefaultPaymentMethodCodes(): ReadonlySet<string> {
  return DEFAULT_PAYMENT_METHOD_CODES;
}

/**
 * `_stripe_get_country` (payment_provider.py:385-396): outlying territories register with
 * their parent territory's country, every other code is returned unchanged.
 */
export function getStripeCountry(countryCode: string | null | undefined): string | null {
  if (countryCode === null || countryCode === undefined) return null;
  return COUNTRY_MAPPING[countryCode] ?? countryCode;
}

/**
 * `_check_connected_account_is_live` (payment_provider.py:59-79): a connected account cannot
 * be switched to test mode.
 */
export function checkConnectedAccountIsLive(input: {
  readonly isLive: boolean;
  readonly hasConnectedAccount: boolean;
}): string | null {
  if (!input.isLive && input.hasConnectedAccount) {
    return 'You cannot set the provider to test mode while it is linked with your Stripe account.';
  }
  return null;
}

/**
 * `_check_onboarding_of_live_provider_is_completed` (payment_provider.py:95-111): a provider
 * cannot go live while a Stripe Connect onboarding is ongoing.
 */
export function checkOnboardingOfLiveProviderIsCompleted(input: {
  readonly isLive: boolean;
  readonly onboardingIsOngoing: boolean;
}): string | null {
  if (input.isLive && input.onboardingIsOngoing) {
    return 'You cannot set the provider to live mode until your onboarding to Stripe is completed.';
  }
  return null;
}

/** The next step `action_start_onboarding` takes. */
export type OnboardingActionPlan =
  | { readonly kind: 'unsupported_country'; readonly message: string }
  | { readonly kind: 'close_window' }
  | { readonly kind: 'create_account_link' };

/**
 * `action_start_onboarding` (payment_provider.py:138-195): an unsupported company country
 * redirects to a warning, a live provider closes the window, and a test provider starts the
 * account-link flow (the account creation and link generation are network calls).
 */
export function planOnboardingAction(input: {
  readonly countryCode: string | null;
  readonly isLive: boolean;
}): OnboardingActionPlan {
  const mappedCountry = getStripeCountry(input.countryCode);
  if (!mappedCountry || !SUPPORTED_COUNTRIES.has(mappedCountry)) {
    return {
      kind: 'unsupported_country',
      message:
        'Stripe Connect is not available in your country, please use another payment provider.',
    };
  }
  if (input.isLive) return { kind: 'close_window' };
  return { kind: 'create_account_link' };
}

/** The feedback notification `action_stripe_create_webhook` returns. */
export type WebhookCreationPlan =
  | {
      readonly kind: 'already_configured';
      readonly notificationType: 'warning';
      readonly message: string;
    }
  | {
      readonly kind: 'missing_secret_key';
      readonly notificationType: 'danger';
      readonly message: string;
    }
  | { readonly kind: 'create'; readonly notificationType: 'info'; readonly message: string };

/**
 * `action_stripe_create_webhook` decision (payment_provider.py:198-238): the webhook is only
 * created when neither a webhook signing secret nor a secret key is set.
 */
export function planWebhookCreation(input: {
  readonly hasWebhookSecret: boolean;
  readonly hasSecretKey: boolean;
}): WebhookCreationPlan {
  if (input.hasWebhookSecret) {
    return {
      kind: 'already_configured',
      notificationType: 'warning',
      message: 'Your Stripe Webhook is already set up.',
    };
  }
  if (!input.hasSecretKey) {
    return {
      kind: 'missing_secret_key',
      notificationType: 'danger',
      message: 'You cannot create a Stripe Webhook if your Stripe Secret Key is not set.',
    };
  }
  return {
    kind: 'create',
    notificationType: 'info',
    message: 'You Stripe Webhook was successfully set up!',
  };
}

/** The body of a Stripe webhook endpoint creation request. payment_provider.py:218-226. */
export interface StripeWebhookCreationPayload {
  readonly url: string;
  readonly 'enabled_events[]': readonly string[];
  readonly api_version: string;
}

/** Build the webhook endpoint creation payload. payment_provider.py:218-226. */
export function buildWebhookCreationPayload(webhookUrl: string): StripeWebhookCreationPayload {
  return {
    url: webhookUrl,
    'enabled_events[]': HANDLED_WEBHOOK_EVENTS,
    api_version: API_VERSION,
  };
}

/**
 * `_get_stripe_webhook_url` (payment_provider.py:273-275): the webhook route under the base
 * URL.
 */
export function getStripeWebhookUrl(baseUrl: string): string {
  return joinUrl(baseUrl, STRIPE_WEBHOOK_URL);
}
