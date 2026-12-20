import { describe, expect, test } from 'bun:test';

import {
  TH_PROXY_TYPES,
  buildThEmvQrPayload,
  checkThProxy,
  checkThQrCode,
  countryProxyKeys,
  displayQrSetting,
  emvQrCodeName,
  thMerchantAccountInfo,
  thQrErrorMessage,
} from '../index';

const thaiBank = {
  countryCode: 'TH',
  proxyType: 'mobile',
  proxyValue: '0810704060',
  accountNumber: '123456789012345678',
};

describe('TH PromptPay EMV QR', () => {
  // l10n_th/tests/test_l10n_th_emv_qr.py::test_emv_qr_vals, whole payload.
  test('the Odoo payload vector for a mobile proxy', () => {
    const payload = buildThEmvQrPayload({
      bank: {
        ...thaiBank,
        includeReference: false,
        partner: { name: 'company_1_data', city: 'Thailand' },
      },
      amount: 100,
      currency: { name: 'THB', rounding: 0.01 },
      freeCommunication: 'INV/TEST/0001',
      structuredCommunication: 'INV/TEST/0001',
      qrMethod: 'emv_qr',
    });
    expect(payload).toBe(
      '00020101021229370016A0000006770101110113006681070406052040000530376454031005802TH5914company_1_data6008Thailand63048B76',
    );
  });

  test('the merchant account information maps each proxy type', () => {
    expect(thMerchantAccountInfo(thaiBank)).toEqual([29, '0016A00000067701011101130066810704060']);
    expect(
      thMerchantAccountInfo({
        ...thaiBank,
        proxyType: 'merchant_tax_id',
        proxyValue: '1234567890123',
      }),
    ).toEqual([29, '0016A00000067701011102131234567890123']);
    expect(
      thMerchantAccountInfo({ ...thaiBank, proxyType: 'ewallet_id', proxyValue: 'EW123' }),
    ).toEqual([29, '0016A0000006770101110305EW123']);
    expect(thMerchantAccountInfo({ ...thaiBank, countryCode: 'VN' })).toBeNull();
    expect(thMerchantAccountInfo({ ...thaiBank, proxyType: 'none' })).toBeNull();
  });

  test('a mobile number replaces its leading 0 by 66 and is padded to 13 digits', () => {
    expect(thMerchantAccountInfo({ ...thaiBank, proxyValue: '0812345678' })?.[1]).toBe(
      '0016A00000067701011101130066812345678',
    );
  });

  test('the proxy constraint checks the type and the value formats', () => {
    expect(checkThProxy(thaiBank)).toBeNull();
    expect(checkThProxy({ ...thaiBank, proxyType: 'none' })).toBeNull();
    expect(checkThProxy({ ...thaiBank, proxyType: null })).toBeNull();
    expect(checkThProxy({ ...thaiBank, countryCode: 'VN', proxyType: 'bogus' })).toBeNull();
    expect(checkThProxy({ ...thaiBank, proxyType: 'bogus' })).toBe(
      'The QR Code Type must be either Ewallet ID, Merchant Tax ID or Mobile Number to generate a Thailand Bank QR code for account number 123456789012345678.',
    );
    expect(checkThProxy({ ...thaiBank, proxyType: 'merchant_tax_id', proxyValue: '123' })).toBe(
      'The Merchant Tax ID must be in the format 1234567890123 for account number 123456789012345678.',
    );
    expect(checkThProxy({ ...thaiBank, proxyType: 'mobile', proxyValue: '081234' })).toBe(
      'The Mobile Number must be in the format 0812345678 for account number 123456789012345678.',
    );
    expect(
      checkThProxy({ ...thaiBank, proxyType: 'merchant_tax_id', proxyValue: '1234567890123' }),
    ).toBeNull();
  });

  test('the country hooks only claim Thailand', () => {
    expect(TH_PROXY_TYPES).toEqual(['ewallet_id', 'merchant_tax_id', 'mobile']);
    expect(emvQrCodeName('TH')).toBe('PromptPay QR Code');
    expect(emvQrCodeName('VN')).toBeUndefined();
    expect(countryProxyKeys('TH')).toBe('ewallet_id,merchant_tax_id,mobile');
    expect(countryProxyKeys('VN')).toBe('');
    expect(displayQrSetting('TH')).toBe(true);
    expect(displayQrSetting('VN')).toBe(false);
  });

  test('the THB-only error keeps Odoo source text', () => {
    expect(thQrErrorMessage('emv_qr', thaiBank, 'USD')).toBe(
      "Can't generate a PayNow QR code with a currency other than THB.",
    );
    expect(thQrErrorMessage('emv_qr', thaiBank, 'THB')).toBeNull();
    expect(thQrErrorMessage('emv_qr', { ...thaiBank, countryCode: 'VN' }, 'VND')).toBeNull();
    expect(thQrErrorMessage('sepa_ct', thaiBank, 'USD')).toBeNull();
  });

  test('the QR check requires a PromptPay identifier', () => {
    expect(checkThQrCode('emv_qr', thaiBank)).toBeNull();
    expect(checkThQrCode('emv_qr', { ...thaiBank, proxyType: 'none' })).toBe(
      'The PayNow Type must be either Ewallet ID, Merchant Tax ID or Mobile Number to generate a Thailand Bank QR code',
    );
    expect(checkThQrCode('emv_qr', { ...thaiBank, proxyType: null })).toBe(
      'The PayNow Type must be either Ewallet ID, Merchant Tax ID or Mobile Number to generate a Thailand Bank QR code',
    );
    expect(checkThQrCode('sepa_ct', { ...thaiBank, proxyType: 'none' })).toBeNull();
  });
});
