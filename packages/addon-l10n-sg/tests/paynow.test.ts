import { describe, expect, test } from 'bun:test';

import {
  SG_PROXY_TYPE_SELECTION,
  buildPayNowQrPayload,
  checkPayNowProxy,
  checkPayNowQrCode,
  isPayNowProxyType,
  payNowAdditionalDataField,
  payNowCountryProxyKeys,
  payNowDisplayQrSetting,
  payNowErrorMessage,
  payNowMerchantAccountInfo,
  payNowQrCodeName,
} from '@odoo/addon-l10n-sg';
import type { EmvBank } from '@odoo/addon-account-qr-code-emv';

const sgBank = (overrides: Partial<EmvBank> = {}): EmvBank => ({
  countryCode: 'SG',
  accountNumber: '123456789012345678',
  includeReference: true,
  proxyType: 'uen',
  proxyValue: '200002150HWCF',
  partner: { name: 'company_1_data', city: 'Singapore' },
  ...overrides,
});

describe('PayNow QR helpers (l10n_sg res_bank.py)', () => {
  test('the whole payload matches the Odoo test vector', () => {
    // test_l10n_sg_emv_qr.py test_emv_qr_vals
    expect(
      buildPayNowQrPayload({
        bank: sgBank(),
        amount: 100,
        currency: { name: 'SGD', rounding: 0.01 },
        freeCommunication: 'INV/TEST/0001',
        structuredCommunication: '',
      }),
    ).toBe(
      '00020101021226400009SG.PAYNOW010120213200002150HWCF0301052040000530370254031005802SG5914company_1_data6009Singapore62170113INV/TEST/0001630416C8',
    );
  });

  test('merchant account info: SG.PAYNOW GUID, proxy code, value, amount not editable', () => {
    expect(
      payNowMerchantAccountInfo(sgBank({ proxyType: 'mobile', proxyValue: '91234567' })),
    ).toEqual([26, '0009SG.PAYNOW0101002089123456703010']);
    expect(
      payNowMerchantAccountInfo(sgBank({ proxyType: 'uen', proxyValue: '200002150HWCF' })),
    ).toEqual([26, '0009SG.PAYNOW010120213200002150HWCF03010']);
    expect(payNowMerchantAccountInfo(sgBank({ countryCode: 'VN' }))).toEqual([null, null]);
  });

  test('additional data field is reference tag 01', () => {
    expect(payNowAdditionalDataField('INV/TEST/0001')).toBe('0113INV/TEST/0001');
  });

  test('proxy types: mobile and uen only', () => {
    expect(SG_PROXY_TYPE_SELECTION.map((entry) => entry.value)).toEqual(['mobile', 'uen']);
    expect(isPayNowProxyType('mobile')).toBe(true);
    expect(isPayNowProxyType('uen')).toBe(true);
    expect(isPayNowProxyType('none')).toBe(false);
    expect(isPayNowProxyType(null)).toBe(false);
  });

  test('country computes: QR name, proxy keys, display setting', () => {
    expect(payNowQrCodeName('SG')).toBe('PayNow QR Code');
    expect(payNowQrCodeName('VN')).toBeUndefined();
    expect(payNowCountryProxyKeys('SG')).toBe('mobile,uen');
    expect(payNowCountryProxyKeys('VN')).toBeUndefined();
    expect(payNowDisplayQrSetting('SG')).toBe(true);
    expect(payNowDisplayQrSetting('VN')).toBeUndefined();
  });

  test('_check_sg_proxy constraint message', () => {
    expect(checkPayNowProxy({ countryCode: 'SG', proxyType: 'mobile' })).toBeNull();
    expect(checkPayNowProxy({ countryCode: 'SG', proxyType: 'uen' })).toBeNull();
    expect(checkPayNowProxy({ countryCode: 'SG', proxyType: 'none' })).toBeNull();
    expect(checkPayNowProxy({ countryCode: 'SG', proxyType: null })).toBeNull();
    expect(checkPayNowProxy({ countryCode: 'VN', proxyType: 'other' })).toBeNull();
    expect(
      checkPayNowProxy({
        countryCode: 'SG',
        proxyType: 'other',
        accountNumber: '123456789012345678',
      }),
    ).toBe(
      'The PayNow Type must be either Mobile or UEN to generate a PayNow QR code for account number 123456789012345678.',
    );
  });

  test('_get_error_messages_for_qr: SGD only for SG, base messages otherwise', () => {
    expect(
      payNowErrorMessage({
        qrMethod: 'emv_qr',
        bank: sgBank(),
        currencyName: 'USD',
      }),
    ).toBe("Can't generate a PayNow QR code with a currency other than SGD.");
    expect(
      payNowErrorMessage({ qrMethod: 'emv_qr', bank: sgBank(), currencyName: 'SGD' }),
    ).toBeNull();
    expect(
      payNowErrorMessage({
        qrMethod: 'emv_qr',
        bank: sgBank({ countryCode: 'VN', accountNumber: '123' }),
        currencyName: 'VND',
      }),
    ).toBe('No EMV QR Code is available for the country of the account 123.');
    expect(payNowErrorMessage({ qrMethod: 'emv_qr', bank: null, currencyName: 'SGD' })).toBe(
      'A bank account is required for EMV QR Code generation.',
    );
  });

  test('_check_for_qr_code_errors: SG proxy first, then the base EMV checks', () => {
    expect(checkPayNowQrCode({ qrMethod: 'emv_qr', bank: sgBank({ proxyType: 'other' }) })).toBe(
      'The PayNow Type must be either Mobile Number or UEN.',
    );
    expect(
      checkPayNowQrCode({
        qrMethod: 'emv_qr',
        bank: sgBank({ partner: { name: 'x', city: null } }),
      }),
    ).toBe('Missing Merchant City.');
    expect(checkPayNowQrCode({ qrMethod: 'emv_qr', bank: sgBank({ proxyValue: null }) })).toBe(
      'Missing Identifier Value.',
    );
    expect(checkPayNowQrCode({ qrMethod: 'emv_qr', bank: sgBank() })).toBeNull();
    expect(
      checkPayNowQrCode({
        qrMethod: 'emv_qr',
        bank: sgBank({
          countryCode: 'VN',
          proxyType: 'none',
          proxyValue: 'x',
          partner: { name: 'x', city: 'Hanoi' },
        }),
      }),
    ).toBeNull();
  });
});
