import { describe, expect, test } from 'bun:test';

import {
  buildBusChannelList,
  buildViewInstalledProviderAction,
  computeOnboardingPaymentModule,
  computePaymentTokenCount,
  computeProviderSupport,
  findInstalledProvider,
  generateAccessToken,
  getManageableTokenPartnerIds,
  getTranslationFrontendModulesName,
  parseTransactionChannel,
  resolveTransactionChannel,
  shouldResendTransactionStatus,
  shouldShowPaymentMethodsEntry,
} from '../index';

// Source: addons/payment/models/res_company.py, res_country.py, res_partner.py,
// ir_http.py, ir_websocket.py, portal_entry.py and wizards/res_config_settings.py.

describe('res.company onboarding (res_company.py:31-41)', () => {
  const base = {
    currencyName: 'USD',
    isStripeSupportedCountry: false,
    isMercadoPagoSupportedCountry: false,
  };

  test('INR comes first, then Stripe, then Mercado Pago', () => {
    expect(
      computeOnboardingPaymentModule({
        ...base,
        currencyName: 'INR',
        isStripeSupportedCountry: true,
      }),
    ).toBe('razorpay');
    expect(computeOnboardingPaymentModule({ ...base, isStripeSupportedCountry: true })).toBe(
      'stripe',
    );
    expect(computeOnboardingPaymentModule({ ...base, isMercadoPagoSupportedCountry: true })).toBe(
      'mercado_pago',
    );
    expect(computeOnboardingPaymentModule(base)).toBeNull();
    expect(computeOnboardingPaymentModule({ ...base, currencyName: null })).toBeNull();
  });
});

describe('res.country provider support (res_country.py:17-29)', () => {
  const options = {
    stripeInstalled: true,
    stripeCountryMapping: { BE: 'BE', DE: 'DE' },
    stripeSupportedCountries: ['BE'],
    mercadoPagoInstalled: true,
    mercadoPagoSupportedCountries: ['AR'],
  };

  test('Stripe maps the code first', () => {
    expect(computeProviderSupport('BE', options).isStripeSupportedCountry).toBe(true);
    expect(computeProviderSupport('DE', options).isStripeSupportedCountry).toBe(false);
    expect(computeProviderSupport('FR', options).isStripeSupportedCountry).toBe(false);
  });

  test('Mercado Pago matches the code directly', () => {
    expect(computeProviderSupport('AR', options).isMercadoPagoSupportedCountry).toBe(true);
    expect(computeProviderSupport('BE', options).isMercadoPagoSupportedCountry).toBe(false);
  });

  test('an uninstalled provider supports nothing', () => {
    expect(
      computeProviderSupport('BE', {
        ...options,
        stripeInstalled: false,
        mercadoPagoInstalled: false,
      }),
    ).toEqual({ isStripeSupportedCountry: false, isMercadoPagoSupportedCountry: false });
  });
});

describe('res.config.settings installed provider', () => {
  const provider = (
    id: number,
    overrides: Partial<{
      moduleState: string | null;
      isPublished: boolean;
      sequence: number;
      name: string;
      companyId: number | null;
    }> = {},
  ) => ({
    id,
    name: `Provider ${id}`,
    moduleState: 'installed',
    isPublished: false,
    sequence: 10,
    companyId: null,
    ...overrides,
  });

  test('providers are filtered by installation and company, then ordered', () => {
    const providers = [
      provider(1, { sequence: 5 }),
      provider(2, { isPublished: true, sequence: 10 }),
      provider(3, { moduleState: 'uninstalled' }),
      provider(4, { companyId: 9 }),
      provider(5, { companyId: 7 }),
      provider(6, { isPublished: true, sequence: 1 }),
    ];
    expect(findInstalledProvider(providers, [7, 5])?.id).toBe(6);
    expect(findInstalledProvider([providers[2]!], [7])).toBeNull();
  });

  test('the action opens the provider form', () => {
    expect(buildViewInstalledProviderAction(5)).toEqual({
      type: 'ir.actions.act_window',
      view_mode: 'form',
      res_model: 'payment.provider',
      views: [[false, 'form']],
      res_id: 5,
    });
  });
});

describe('res.partner tokens (res_partner.py)', () => {
  test('counts are grouped by partner and default to zero', () => {
    const counts = computePaymentTokenCount([1, 2], [1, 1, 2, 3]);
    expect([...counts.entries()]).toEqual([
      [1, 2],
      [2, 1],
    ]);
  });

  test('the commercial partner tokens are manageable', () => {
    expect(getManageableTokenPartnerIds(1, 1)).toEqual([1]);
    expect(getManageableTokenPartnerIds(1, 5)).toEqual([1, 5]);
  });
});

describe('ir.http, ir.websocket and portal.entry', () => {
  const secret = 'test-secret';

  test('the payment module joins the frontend translation modules', () => {
    expect(getTranslationFrontendModulesName(['mail'])).toEqual(['mail', 'payment']);
  });

  test('transaction channels parse id and token', () => {
    expect(parseTransactionChannel('payment_transaction_channel:12,abc')).toEqual({
      transactionId: 12,
      accessToken: 'abc',
    });
    expect(parseTransactionChannel('payment_transaction_channel:abc,def')).toBeNull();
    expect(parseTransactionChannel('payment_transaction_channel:12')).toBeNull();
    expect(parseTransactionChannel('other:12,abc')).toBeNull();
  });

  test('a channel resolves only with an existing transaction and valid token', () => {
    const token = generateAccessToken(secret, [12]);
    expect(
      resolveTransactionChannel(`payment_transaction_channel:12,${token}`, secret, () => true),
    ).toBe(12);
    expect(
      resolveTransactionChannel(`payment_transaction_channel:12,${token}`, secret, () => false),
    ).toBeNull();
    expect(
      resolveTransactionChannel('payment_transaction_channel:12,bad', secret, () => true),
    ).toBeNull();
  });

  test('invalid transaction channels are dropped from the bus list', () => {
    const token = generateAccessToken(secret, [12]);
    expect(
      buildBusChannelList(
        [`payment_transaction_channel:12,${token}`, 'other', 'payment_transaction_channel:bad'],
        secret,
        () => true,
      ),
    ).toEqual([12, 'other']);
  });

  test('only post-processed transactions resend their status', () => {
    expect(shouldResendTransactionStatus(true)).toBe(true);
    expect(shouldResendTransactionStatus(false)).toBe(false);
  });

  test('the payment methods card hides without methods or tokens', () => {
    expect(
      shouldShowPaymentMethodsEntry({
        hasMethodsAllowingTokenization: true,
        hasExistingTokens: false,
      }),
    ).toBe(true);
    expect(
      shouldShowPaymentMethodsEntry({
        hasMethodsAllowingTokenization: false,
        hasExistingTokens: true,
      }),
    ).toBe(true);
    expect(
      shouldShowPaymentMethodsEntry({
        hasMethodsAllowingTokenization: false,
        hasExistingTokens: false,
      }),
    ).toBe(false);
  });
});
