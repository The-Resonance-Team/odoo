import { describe, expect, test } from 'bun:test';

import {
  buildDisplayPaymentRequest,
  buildStickerPaymentRequest,
  canCancelBancontactPayment,
  canCreateBancontactPayment,
  canFetchBancontactSticker,
  checkBancontactCurrency,
  checkBancontactStickerSinglePosConfig,
  filterDefaultPaymentMethods,
  getAdditionalPaymentFields,
  getBancontactApiUrl,
  getBancontactStickerDownloadUrl,
  getBancontactStickerImageRequest,
  getCallbackUrl,
  normalizeBancontactQrCodeUrl,
  normalizeBancontactReference,
  prepareBancontactPaymentRequest,
  toBancontactAmountCents,
} from '../index';

describe('pos.payment.method Bancontact decisions (Odoo pos_payment_method.py)', () => {
  test('currency constraint only applies to bancontact provider and supported currencies', () => {
    expect(
      checkBancontactCurrency({
        id: 1,
        paymentProvider: 'adyen',
        bancontactUsage: 'display',
        companyCurrencyName: 'USD',
        configIds: [],
      }),
    ).toBeNull();

    expect(
      checkBancontactCurrency({
        id: 1,
        paymentProvider: 'bancontact_pay',
        bancontactUsage: 'display',
        journalCurrencyName: 'EUR',
        companyCurrencyName: 'USD',
        configIds: [],
      }),
    ).toBeNull();

    expect(
      checkBancontactCurrency({
        id: 1,
        paymentProvider: 'bancontact_pay',
        bancontactUsage: 'display',
        companyCurrencyName: 'USD',
        configIds: [],
      }),
    ).toContain('Bancontact Pay only supports these currencies: EUR.');
  });

  test('sticker method can only be linked to one POS config', () => {
    expect(
      checkBancontactStickerSinglePosConfig({
        paymentProvider: 'bancontact_pay',
        bancontactUsage: 'sticker',
        configIds: [1],
      }),
    ).toBeNull();
    expect(
      checkBancontactStickerSinglePosConfig({
        paymentProvider: 'bancontact_pay',
        bancontactUsage: 'sticker',
        configIds: [1, 2],
      }),
    ).toBe(
      'One Bancontact Pay sticker payment method can only be linked to one POS configuration.',
    );
    expect(
      checkBancontactStickerSinglePosConfig({
        paymentProvider: 'bancontact_pay',
        bancontactUsage: 'display',
        configIds: [1, 2],
      }),
    ).toBeNull();
  });

  test('API URL selection and callback URL', () => {
    expect(getBancontactApiUrl('merchant', false)).toBe('https://merchant.api.bancontact.net');
    expect(getBancontactApiUrl('merchant', true)).toBe(
      'https://merchant.api.preprod.bancontact.net',
    );
    expect(getCallbackUrl('https://pos.example.com', 7, 9)).toBe(
      'https://pos.example.com/bancontact_pay/webhook?config_id=7&payment_method_id=9',
    );
    expect(getBancontactStickerDownloadUrl(9)).toBe('/bancontact_pay/sticker/9');
  });

  test('reference normalization and amount cents', () => {
    expect(normalizeBancontactReference('abc-def-123')).toBe('abcdef123');
    expect(normalizeBancontactReference('a-'.repeat(40))).toHaveLength(35);
    expect(toBancontactAmountCents(10.2)).toBe(1020);
    expect(toBancontactAmountCents(0.005)).toBe(1);
  });

  test('display payment request payload', () => {
    const req = buildDisplayPaymentRequest(
      { id: 9, bancontactTestMode: true },
      {
        uuid: '1234-5678-9abc-def0',
        amount: 12.34,
        currency: 'EUR',
        configId: 3,
        shopName: 'My Shop',
        description: 'Order 001',
      },
      'https://pos.example.com',
    );
    expect(req.url).toBe('https://merchant.api.preprod.bancontact.net/v3/payments');
    expect(req.payload).toEqual({
      reference: '123456789abcdef0',
      amount: 1234,
      currency: 'EUR',
      description: 'Order 001',
      identifyCallbackUrl:
        'https://pos.example.com/bancontact_pay/webhook?config_id=3&payment_method_id=9',
      callbackUrl: 'https://pos.example.com/bancontact_pay/webhook?config_id=3&payment_method_id=9',
    });
  });

  test('sticker payment request payload', () => {
    const req = buildStickerPaymentRequest(
      { id: 9, bancontactTestMode: false },
      {
        uuid: '1234-5678',
        amount: 5,
        currency: 'EUR',
        configId: 33,
        shopName: 'A very long shop name that should be truncated',
        description: 'd'.repeat(200),
      },
      'https://pos.example.com',
    );
    expect(req.url).toBe('https://merchant.api.bancontact.net/v3/payments/pos');
    expect(req.payload.reference).toBe('12345678');
    expect(req.payload.amount).toBe(500);
    expect(req.payload.posId).toBe('pm9');
    expect(req.payload.shopId).toBe('pos33');
    expect((req.payload.shopName as string).length).toBe(36);
    expect((req.payload.description as string).length).toBe(140);
  });

  test('prepare request dispatches by usage', () => {
    const base = { id: 1, bancontactTestMode: false };
    const data = {
      uuid: 'u',
      amount: 1,
      currency: 'EUR',
      configId: 2,
      shopName: 's',
      description: 'd',
    };
    expect(
      prepareBancontactPaymentRequest({ ...base, bancontactUsage: 'display' }, data, 'https://x')
        .url,
    ).toEndWith('/v3/payments');
    expect(
      prepareBancontactPaymentRequest({ ...base, bancontactUsage: 'sticker' }, data, 'https://x')
        .url,
    ).toEndWith('/v3/payments/pos');
  });

  test('create/cancel/sticker guards', () => {
    expect(canCreateBancontactPayment({ paymentProvider: 'bancontact_pay' })).toBeNull();
    expect(canCreateBancontactPayment({ paymentProvider: 'adyen' })).toContain('only be created');
    expect(canCancelBancontactPayment({ paymentProvider: 'adyen' })).toContain('only be cancelled');
    expect(
      canFetchBancontactSticker({
        paymentProvider: 'adyen',
        bancontactUsage: 'sticker',
        bancontactPpid: 'x',
      }),
    ).toContain('provider');
    expect(
      canFetchBancontactSticker({
        paymentProvider: 'bancontact_pay',
        bancontactUsage: 'display',
        bancontactPpid: 'x',
      }),
    ).toContain('Static Sticker');
    expect(
      canFetchBancontactSticker({
        paymentProvider: 'bancontact_pay',
        bancontactUsage: 'sticker',
        bancontactPpid: null,
      }),
    ).toContain('PPID');
    expect(
      canFetchBancontactSticker({
        paymentProvider: 'bancontact_pay',
        bancontactUsage: 'sticker',
        bancontactPpid: 'PP',
      }),
    ).toBeNull();
  });

  test('sticker image request and QR code normalization', () => {
    expect(
      getBancontactStickerImageRequest({ id: 9, bancontactPpid: 'PPID', bancontactTestMode: true }),
    ).toEqual({
      url: 'https://qrcodegenerator.api.preprod.bancontact.net/qrcode',
      params: { f: 'PNG', s: 'XL', c: 'https://payconiq.com/l/1/PPID/pm9' },
    });
    expect(normalizeBancontactQrCodeUrl('https://qr')).toBe('https://qr&f=SVG');
    expect(normalizeBancontactQrCodeUrl(undefined)).toBe('');
  });

  test('default methods filter excludes bancontact stickers only', () => {
    const methods = [
      { id: 1, paymentProvider: 'bancontact_pay', bancontactUsage: 'sticker' },
      { id: 2, paymentProvider: 'bancontact_pay', bancontactUsage: 'display' },
      { id: 3, paymentProvider: 'cash', bancontactUsage: null },
    ];
    expect(filterDefaultPaymentMethods(methods).map((m) => m.id)).toEqual([2, 3]);
  });

  test('additional payment fields', () => {
    expect(getAdditionalPaymentFields([])).toEqual(['bancontact_id']);
  });
});
