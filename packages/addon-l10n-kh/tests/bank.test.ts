import { describe, expect, test } from 'bun:test';

import {
  checkKhProxy,
  checkKhQrCode,
  countryProxyKeys,
  displayQrSetting,
  emvQrCodeName,
  khQrErrorMessage,
  type KhPartnerBank,
} from '@odoo/addon-l10n-kh';

// Ported from odoo-old/addons/l10n_kh/models/res_bank.py at Odoo 20 commit
// 67611077d3ee. Null proxyType models Odoo's False empty value.
const KHR = { name: 'KHR' };
const USD = { name: 'USD' };
const EUR = { name: 'EUR' };

function khBank(overrides: Partial<KhPartnerBank> = {}): KhPartnerBank {
  return {
    countryCode: 'KH',
    proxyType: 'bakong_id_solo',
    proxyValue: 'sokha@acleda',
    includeReference: true,
    partner: { name: 'KH Company', city: 'Phnom Penh' },
    ...overrides,
  };
}

describe('Bakong proxy constraint (_check_kh_proxy, res_bank.py:21-30)', () => {
  test('accepts the two Bakong types, none, unset and non-KH accounts', () => {
    expect(
      checkKhProxy({ countryCode: 'KH', proxyType: 'bakong_id_solo', proxyValue: 'a@b' }),
    ).toBeNull();
    expect(
      checkKhProxy({
        countryCode: 'KH',
        proxyType: 'bakong_id_merchant',
        proxyValue: 'a@b',
        merchantId: 'M1',
      }),
    ).toBeNull();
    expect(checkKhProxy({ countryCode: 'KH', proxyType: 'none' })).toBeNull();
    expect(checkKhProxy({ countryCode: 'KH', proxyType: null })).toBeNull();
    expect(checkKhProxy({ countryCode: 'US', proxyType: 'iban' })).toBeNull();
  });

  test('rejects another identifier type for a KH account', () => {
    expect(checkKhProxy({ countryCode: 'KH', proxyType: 'iban' })).toBe(
      'The account identifier type must be Bakong Account ID',
    );
  });

  test('rejects a missing, malformed or too long Bakong identifier', () => {
    const message = 'Please enter a valid Bakong Account ID.';
    expect(checkKhProxy({ countryCode: 'KH', proxyType: 'bakong_id_solo', proxyValue: null })).toBe(
      message,
    );
    expect(
      checkKhProxy({ countryCode: 'KH', proxyType: 'bakong_id_solo', proxyValue: 'no-at' }),
    ).toBe(message);
    expect(
      checkKhProxy({ countryCode: 'KH', proxyType: 'bakong_id_solo', proxyValue: '@bank' }),
    ).toBe(message);
    // 33 code points: one over Odoo's limit.
    const tooLong = 'a@' + 'b'.repeat(31);
    expect(
      checkKhProxy({ countryCode: 'KH', proxyType: 'bakong_id_solo', proxyValue: tooLong }),
    ).toBe(message);
    // Exactly 32 code points is accepted.
    const atLimit = 'a@' + 'b'.repeat(30);
    expect(
      checkKhProxy({ countryCode: 'KH', proxyType: 'bakong_id_solo', proxyValue: atLimit }),
    ).toBeNull();
  });

  test('follows Python re.match: one trailing newline still matches', () => {
    expect(
      checkKhProxy({ countryCode: 'KH', proxyType: 'bakong_id_solo', proxyValue: 'a@b\n' }),
    ).toBeNull();
    expect(
      checkKhProxy({ countryCode: 'KH', proxyType: 'bakong_id_solo', proxyValue: 'a@b\nc' }),
    ).toBe('Please enter a valid Bakong Account ID.');
  });

  test('a corporate account needs the merchant id', () => {
    expect(
      checkKhProxy({
        countryCode: 'KH',
        proxyType: 'bakong_id_merchant',
        proxyValue: 'a@b',
        merchantId: null,
      }),
    ).toBe('Merchant ID is missing.');
  });
});

describe('KH compute hooks (res_bank.py:45-58)', () => {
  test('EMV QR name, country proxy keys and display setting', () => {
    expect(emvQrCodeName('KH')).toBe('KHQR Code');
    expect(emvQrCodeName('US')).toBeUndefined();
    expect(countryProxyKeys('KH')).toBe('bakong_id_solo,bakong_id_merchant');
    expect(countryProxyKeys('US')).toBe('');
    expect(displayQrSetting('KH', true)).toBe(true);
    expect(displayQrSetting('KH', false)).toBe(false);
    // The base compute always sets false outside KH.
    expect(displayQrSetting('US', true)).toBe(false);
  });
});

describe('KHQR error messages (res_bank.py:83-89)', () => {
  test('KHR and USD are the only accepted currencies', () => {
    expect(khQrErrorMessage({ qrMethod: 'emv_qr', bank: khBank(), currency: KHR })).toBeNull();
    expect(khQrErrorMessage({ qrMethod: 'emv_qr', bank: khBank(), currency: USD })).toBeNull();
    expect(khQrErrorMessage({ qrMethod: 'emv_qr', bank: khBank(), currency: EUR })).toBe(
      "Can't generate a KHQR code with a currency other than KHR or USD.",
    );
  });

  test('non-KH accounts keep the base message', () => {
    const bank = khBank({ countryCode: 'US', accountNumber: '123' });
    expect(khQrErrorMessage({ qrMethod: 'emv_qr', bank, currency: EUR })).toBe(
      'No EMV QR Code is available for the country of the account 123.',
    );
  });

  test('non-EMV methods are left to the caller', () => {
    expect(khQrErrorMessage({ qrMethod: 'sepa_qr', bank: khBank(), currency: EUR })).toBeNull();
  });
});

describe('KHQR error check (res_bank.py:91-95)', () => {
  test('a KH account must use a Bakong identifier type', () => {
    expect(
      checkKhQrCode({
        qrMethod: 'emv_qr',
        bank: khBank({ proxyType: 'none' }),
        currency: KHR,
      }),
    ).toBe('The account identifier type of KHQR must be a Bakong Account ID');
  });

  test('the base checks still run on the KH merchant information', () => {
    const noCity = khBank({ partner: { name: 'KH Company', city: null } });
    expect(checkKhQrCode({ qrMethod: 'emv_qr', bank: noCity, currency: KHR })).toBe(
      'Missing Merchant City.',
    );
    const noValue = khBank({ proxyValue: null });
    expect(checkKhQrCode({ qrMethod: 'emv_qr', bank: noValue, currency: KHR })).toBe(
      'Missing Identifier Value.',
    );
  });

  test('a complete corporate account passes', () => {
    expect(
      checkKhQrCode({
        qrMethod: 'emv_qr',
        bank: khBank({
          proxyType: 'bakong_id_merchant',
          proxyValue: 'shop@acleda',
          merchantId: 'M123',
          bankName: 'ACLEDA',
        }),
        currency: KHR,
      }),
    ).toBeNull();
  });

  test('non-EMV methods are left to the caller', () => {
    expect(
      checkKhQrCode({ qrMethod: 'sepa_qr', bank: khBank({ proxyType: 'none' }), currency: KHR }),
    ).toBeNull();
  });
});
