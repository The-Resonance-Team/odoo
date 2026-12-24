import { describe, expect, test } from 'bun:test';

import {
  authorizationWriteValues,
  ACCESS_TOKEN_BACKDATE_MS,
  directPaymentPayload,
  planAuthorizationReturn,
  shouldProcessRedirect,
  shouldProcessWebhook,
  verifiedReferenceMatches,
  webhookProcessingData,
} from '@odoo/addon-payment-mercado-pago';

// controllers/payment.py and controllers/onboarding.py (Odoo 20 @
// 67611077d3ee); the Odoo test file is tests/test_processing_flows.py.

describe('redirect return (payment.py:55-68)', () => {
  test('a null payment id is a cancellation and is not processed', () => {
    expect(shouldProcessRedirect({ payment_id: 'null' })).toBe(false);
    expect(shouldProcessRedirect({ payment_id: '123' })).toBe(true);
    expect(shouldProcessRedirect({})).toBe(true);
  });
});

describe('webhook (payment.py:77-98)', () => {
  test('only payment created/updated actions are processed', () => {
    expect(shouldProcessWebhook({ action: 'payment.created' })).toBe(true);
    expect(shouldProcessWebhook({ action: 'payment.updated' })).toBe(true);
    expect(shouldProcessWebhook({ action: 'payment.other' })).toBe(false);
    expect(shouldProcessWebhook({})).toBe(false); // IPNs carry no action
  });

  test('the forwarded data uses the URL reference and the notification id', () => {
    expect(webhookProcessingData('REF', { action: 'payment.created', data: { id: '99' } })).toEqual(
      { external_reference: 'REF', payment_id: '99' },
    );
    expect(webhookProcessingData('REF', {})).toEqual({
      external_reference: 'REF',
      payment_id: undefined,
    });
  });
});

describe('_verify_and_process (payment.py:100-123)', () => {
  test('the verified reference must match the transaction', () => {
    expect(verifiedReferenceMatches('REF', { external_reference: 'REF' })).toBe(true);
    expect(verifiedReferenceMatches('REF', { external_reference: 'OTHER' })).toBe(false);
    expect(verifiedReferenceMatches('REF', {})).toBe(false);
  });
});

describe('direct payment payload (payment.py:39-46)', () => {
  test('the brick values complete the payment request payload', () => {
    const base = {
      external_reference: 'REF',
      notification_url: 'https://example.com/payment/mercado_pago/webhook/REF',
      statement_descriptor: 'My Company',
      additional_info: { items: [{ title: 'REF', quantity: 1 as const, unit_price: 1 }] },
      payer: { first_name: 'Jane', last_name: 'Doe', email: null },
    };
    expect(
      directPaymentPayload(base, {
        transactionAmount: '1500',
        token: 'tok',
        installments: 3,
        paymentMethodBrand: 'visa',
        issuerId: '71',
      }),
    ).toEqual({
      ...base,
      transaction_amount: 1500,
      token: 'tok',
      installments: 3,
      payment_method_id: 'visa',
      issuer_id: '71',
    });
  });
});

describe('OAuth return (onboarding.py:18-85)', () => {
  const common = {
    providerId: 42,
    providerCode: 'mercado_pago',
    csrfValid: true,
    authorizationCode: 'auth-code',
    accountCountryCode: 'MX',
    isLive: true,
    providerActionId: 7,
  } as const;

  test('an unknown or non-Mercado Pago provider is invalid', () => {
    expect(planAuthorizationReturn({ ...common, providerCode: null })).toEqual({
      kind: 'invalid-provider',
    });
    expect(planAuthorizationReturn({ ...common, providerCode: 'stripe' })).toEqual({
      kind: 'invalid-provider',
    });
  });

  test('the CSRF check comes before the authorization code', () => {
    expect(planAuthorizationReturn({ ...common, csrfValid: false })).toEqual({ kind: 'forbidden' });
    expect(
      planAuthorizationReturn({ ...common, csrfValid: false, authorizationCode: null }),
    ).toEqual({ kind: 'forbidden' });
  });

  test('a cancelled authorization redirects to the provider form', () => {
    expect(planAuthorizationReturn({ ...common, authorizationCode: null })).toEqual({
      kind: 'redirect',
      redirectUrl: '/odoo/action-7/42',
    });
  });

  test('an authorization code is exchanged through the proxy', () => {
    expect(planAuthorizationReturn(common)).toEqual({
      kind: 'exchange',
      redirectUrl: '/odoo/action-7/42',
      proxyPayload: {
        authorization_code: 'auth-code',
        account_country_code: 'mx',
        is_live: true,
      },
    });
  });

  test('the response values are written back with a backdated expiry', () => {
    const now = 1_000_000;
    expect(
      authorizationWriteValues(
        {
          access_token: 'A',
          refresh_token: 'R',
          public_key: 'PK',
          expires_in: 100,
        },
        now,
      ),
    ).toEqual({
      mercado_pago_access_token: 'A',
      mercado_pago_refresh_token: 'R',
      mercado_pago_access_token_expiry: now + 100_000 - ACCESS_TOKEN_BACKDATE_MS,
      mercado_pago_public_key: 'PK',
      allow_tokenization: true,
    });
  });
});
