import { describe, expect, test } from 'bun:test';

import {
  extractUrlParams,
  getCredentialsEndpoint,
  getOauthTokenRequestData,
  getOnboardingCredentialsValues,
  getOnboardingUrls,
  getOnboardingValidationError,
} from '@odoo/addon-payment-paypal';

const input = {
  baseUrl: 'https://example.com',
  actionId: 42,
  providerId: 7,
  partnerId: 'P1',
  partnerClientId: 'C1',
  sellerNonce: 'N1',
  isLive: false,
} as const;

describe('init_onboarding', () => {
  test('sandbox URLs carry every partner parameter', () => {
    const urls = getOnboardingUrls(input);
    expect(
      urls.paypal_url.startsWith('https://www.sandbox.paypal.com/bizsignup/partner/entry?'),
    ).toBe(true);
    expect(urls.partner_sdk_url).toBe(
      'https://www.sandbox.paypal.com/webapps/merchantboarding/js/lib/lightbox/partner.js',
    );
    expect(extractUrlParams(urls.paypal_url)).toEqual({
      partnerId: 'P1',
      partnerClientId: 'C1',
      product: 'ppcp',
      secondaryProducts: 'payment_methods,advanced_vaulting',
      capabilities: 'paypal_wallet_vaulting_advanced',
      features: 'payment,refund,access_merchant_information,billing_agreement,vault',
      integrationType: 'FO',
      partnerLogoUrl: 'https://example.com/web/static/img/odoo_logo.svg',
      returnToPartnerUrl: 'https://example.com/odoo/action-42/7',
      displayMode: 'minibrowser',
      sellerNonce: 'N1',
    });
  });

  test('live onboarding uses the production host', () => {
    expect(getOnboardingUrls({ ...input, isLive: true }).partner_sdk_url).toBe(
      'https://www.paypal.com/webapps/merchantboarding/js/lib/lightbox/partner.js',
    );
  });
});

describe('finalize_onboarding', () => {
  test('the authorization code and shared id are both required', () => {
    expect(getOnboardingValidationError('code', 'shared')).toBeNull();
    expect(getOnboardingValidationError(null, 'shared')).toBe(
      'PayPal did not return the authorization code or the shared id.',
    );
    expect(getOnboardingValidationError('code', null)).toBe(
      'PayPal did not return the authorization code or the shared id.',
    );
  });

  test('token request data and credentials endpoint', () => {
    expect(getOauthTokenRequestData('code', 'nonce')).toEqual({
      grant_type: 'authorization_code',
      code: 'code',
      code_verifier: 'nonce',
    });
    expect(getCredentialsEndpoint('P1')).toBe(
      '/v1/customer/partners/P1/merchant-integrations/credentials',
    );
  });

  test('credentials response values are written on the provider', () => {
    expect(
      getOnboardingCredentialsValues({
        client_id: 'cid',
        client_secret: 'secret',
        payer_id: 'account',
      }),
    ).toEqual({
      paypal_client_id: 'cid',
      paypal_client_secret: 'secret',
      paypal_account_id: 'account',
      paypal_is_oauth_onboarded: true,
      is_published: true,
    });
  });
});
