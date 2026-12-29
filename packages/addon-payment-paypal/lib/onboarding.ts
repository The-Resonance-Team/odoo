// Pure port of payment_paypal/controllers/onboarding.py URL and value
// builders (Odoo 20 @ 67611077d3ee). Browsing records, writing and sending
// requests stay with the caller.
import { urlencode } from './urls';

export interface PaypalOnboardingUrlsInput {
  readonly baseUrl: string;
  /** The id of the payment provider action the redirect returns to. */
  readonly actionId: number;
  readonly providerId: number;
  readonly partnerId: string;
  readonly partnerClientId: string;
  readonly sellerNonce: string;
  readonly isLive: boolean;
}

export interface PaypalOnboardingUrls {
  readonly paypal_url: string;
  readonly partner_sdk_url: string;
}

/** `init_onboarding` (controllers/onboarding.py:...): the two URLs the client opens. */
export function getOnboardingUrls(input: PaypalOnboardingUrlsInput): PaypalOnboardingUrls {
  const redirectUrl = `/odoo/action-${input.actionId}/${input.providerId}`;
  const params: Record<string, string> = {
    partnerId: input.partnerId,
    partnerClientId: input.partnerClientId,
    product: 'ppcp',
    secondaryProducts: 'payment_methods,advanced_vaulting',
    capabilities: 'paypal_wallet_vaulting_advanced',
    features: 'payment,refund,access_merchant_information,billing_agreement,vault',
    integrationType: 'FO',
    partnerLogoUrl: `${input.baseUrl}/web/static/img/odoo_logo.svg`,
    returnToPartnerUrl: `${input.baseUrl}${redirectUrl}`,
    displayMode: 'minibrowser',
    sellerNonce: input.sellerNonce,
  };
  const merchantUrl = input.isLive ? 'https://www.paypal.com' : 'https://www.sandbox.paypal.com';
  return {
    paypal_url: `${merchantUrl}/bizsignup/partner/entry?${urlencode(params)}`,
    partner_sdk_url: `${merchantUrl}/webapps/merchantboarding/js/lib/lightbox/partner.js`,
  };
}

/** `finalize_onboarding` argument check (controllers/onboarding.py:...). */
export function getOnboardingValidationError(
  authCode: string | null,
  sharedId: string | null,
): string | null {
  if (!authCode || !sharedId) {
    return 'PayPal did not return the authorization code or the shared id.';
  }
  return null;
}

/** `finalize_onboarding` OAuth token request data. */
export function getOauthTokenRequestData(
  authCode: string,
  sellerNonce: string | null,
): Record<string, string> {
  return { grant_type: 'authorization_code', code: authCode, code_verifier: sellerNonce ?? '' };
}

/** The credentials endpoint `finalize_onboarding` reads. */
export function getCredentialsEndpoint(partnerId: string): string {
  return `/v1/customer/partners/${partnerId}/merchant-integrations/credentials`;
}

export interface PaypalCredentialsResponse {
  readonly client_id?: string | null;
  readonly client_secret?: string | null;
  readonly payer_id?: string | null;
}

/** The provider values `finalize_onboarding` writes (controllers/onboarding.py:...). */
export function getOnboardingCredentialsValues(
  response: PaypalCredentialsResponse,
): Record<string, string | boolean | null> {
  return {
    paypal_client_id: response.client_id ?? null,
    paypal_client_secret: response.client_secret ?? null,
    paypal_account_id: response.payer_id ?? null,
    paypal_is_oauth_onboarded: true,
    is_published: true,
  };
}
