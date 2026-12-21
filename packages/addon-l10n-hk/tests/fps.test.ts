import { describe, expect, test } from 'bun:test';

import {
  HkPortError,
  buildHkEmvQrPayload,
  checkHkProxy,
  checkHkQrCode,
  countryProxyKeys,
  displayQrSetting,
  emvQrCodeName,
  hkAdditionalDataField,
  hkMerchantAccountInfo,
  hkQrErrorMessage,
  type HkPartnerBank,
  type HkQrCurrency,
} from '@odoo/addon-l10n-hk';

// Ported from odoo-old/addons/l10n_hk/tests/test_l10n_hk_emv_qr.py
// (Odoo 20 @ 67611077d3ee). Odoo builds these through the ORM; the rewrite
// calls the pure functions with the same field values.
const HKD: HkQrCurrency = { name: 'HKD', rounding: 0.01 };
const CNY: HkQrCurrency = { name: 'CNY', rounding: 0.01 };
const USD: HkQrCurrency = { name: 'USD', rounding: 0.01 };

/** cls.acc_emv_hk (test file:23-30). */
function emvBank(overrides: Partial<HkPartnerBank> = {}): HkPartnerBank {
  return {
    countryCode: 'HK',
    proxyType: 'mobile',
    proxyValue: '+852-67891234',
    includeReference: true,
    accountNumber: '123456789012345678',
    partner: { name: 'company_1_data', city: 'HK' },
    ...overrides,
  };
}

/** Top-level TLV fields of an EMVCo payload, for structural assertions. */
function tlv(payload: string): Map<string, string> {
  const fields = new Map<string, string>();
  let offset = 0;
  while (offset < payload.length) {
    const tag = payload.slice(offset, offset + 2);
    const length = Number(payload.slice(offset + 2, offset + 4));
    fields.set(tag, payload.slice(offset + 4, offset + 4 + length));
    offset += 4 + length;
  }
  return fields;
}

describe('FPS payload (test_emv_qr_vals, test file:89-102)', () => {
  test('valid payload is the EMVCo TLV string with the CRC', () => {
    expect(
      buildHkEmvQrPayload({
        bank: emvBank(),
        amount: 100,
        currency: HKD,
        freeCommunication: 'INV/TEST/0001',
        structuredCommunication: '',
      }),
    ).toBe(
      '00020101021226330012hk.com.hkicl0313+852-6789123452040000530334454031005802HK5914company_1_data6002HK62170513INV/TEST/00016304A154',
    );
  });

  test('a non-integer amount keeps its decimal part (test_emv_qr_vals_with_non_integer_amount, test file:104-119)', () => {
    expect(
      buildHkEmvQrPayload({
        bank: emvBank(),
        amount: 100.5,
        currency: HKD,
        freeCommunication: 'INV/TEST/0002',
        structuredCommunication: '',
      }),
    ).toBe(
      '00020101021226330012hk.com.hkicl0313+852-678912345204000053033445405100.55802HK5914company_1_data6002HK62170513INV/TEST/000263049E64',
    );
  });

  test('each proxy type maps to its FPS identifier tag', () => {
    const cases = [
      ['id', '02', '1234567'],
      ['mobile', '03', '+852-67891234'],
      ['email', '04', 'company@example.hk'],
    ] as const;
    for (const [proxyType, tag, value] of cases) {
      const info = hkMerchantAccountInfo(emvBank({ proxyType, proxyValue: value }));
      expect(info?.[0]).toBe(26);
      expect(info?.[1]).toBe(
        '0012hk.com.hkicl' + tag + String(value.length).padStart(2, '0') + value,
      );
    }
  });

  test('an unsupported proxy type raises the KeyError port', () => {
    let error: unknown;
    try {
      hkMerchantAccountInfo(emvBank({ proxyType: 'none' }));
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(HkPortError);
    expect((error as HkPortError).code).toBe('unsupported_fps_proxy_type');
  });

  test('include_reference false omits the additional data field', () => {
    const payload = buildHkEmvQrPayload({
      bank: emvBank({ includeReference: false }),
      amount: 100,
      currency: HKD,
      freeCommunication: 'INV/TEST/0001',
    });
    expect(tlv(payload).has('62')).toBe(false);
    expect(hkAdditionalDataField(emvBank(), 'INV/TEST/0001')).toBe('0513INV/TEST/0001');
    expect(hkAdditionalDataField(emvBank({ countryCode: 'NZ' }), 'INV/TEST/0001')).toBeNull();
  });

  test('a non-HK account has no FPS merchant information', () => {
    expect(hkMerchantAccountInfo(emvBank({ countryCode: 'NZ' }))).toBeNull();
  });
});

describe('FPS user errors (test_emv_qr_code_generation, test file:64-87)', () => {
  test('a currency other than HKD or CNY is rejected', () => {
    expect(hkQrErrorMessage({ bank: emvBank(), currency: USD, qrMethod: 'emv_qr' })).toBe(
      "Can't generate a FPS QR code with a currency other than HKD or CNY.",
    );
    expect(hkQrErrorMessage({ bank: emvBank(), currency: HKD, qrMethod: 'emv_qr' })).toBeNull();
    expect(hkQrErrorMessage({ bank: emvBank(), currency: CNY, qrMethod: 'emv_qr' })).toBeNull();
  });

  test('a non-HK account with emv_qr is not eligible (test_invoice_default_code, test file:121-126)', () => {
    const nz = emvBank({ countryCode: 'NZ' });
    expect(hkQrErrorMessage({ bank: nz, currency: HKD, qrMethod: 'emv_qr' })).toBe(
      'No EMV QR Code is available for the country of the account 123456789012345678.',
    );
    // No eligible method is found, so Odoo's _generate_qr_code returns None.
    expect(hkQrErrorMessage({ bank: nz, currency: HKD, qrMethod: 'sepa_qr' })).toBeNull();
  });

  test('a missing merchant city is rejected after the FPS checks', () => {
    const noCity = emvBank({ partner: { name: 'company_1_data', city: null } });
    expect(hkQrErrorMessage({ bank: noCity, currency: HKD, qrMethod: 'emv_qr' })).toBeNull();
    expect(checkHkQrCode({ bank: noCity, currency: HKD, qrMethod: 'emv_qr' })).toBe(
      'Missing Merchant City.',
    );
  });

  test('an account without FPS information is rejected', () => {
    // cls.acc_emv_hk_without_fps_info (test file:33-37): proxy_type defaults to 'none'.
    const noFps = emvBank({ proxyType: 'none', proxyValue: null, includeReference: false });
    expect(checkHkQrCode({ bank: noFps, currency: HKD, qrMethod: 'emv_qr' })).toBe(
      'The FPS Type must be either ID, Mobile or Email to generate a FPS QR code.',
    );
  });

  test('an unset proxy type is the same FPS message, not the base one', () => {
    const noProxy = emvBank({ proxyType: null, proxyValue: null });
    expect(checkHkQrCode({ bank: noProxy, currency: HKD, qrMethod: 'emv_qr' })).toBe(
      'The FPS Type must be either ID, Mobile or Email to generate a FPS QR code.',
    );
  });

  test('a missing identifier value is reported by the base check', () => {
    expect(
      checkHkQrCode({ bank: emvBank({ proxyValue: null }), currency: HKD, qrMethod: 'emv_qr' }),
    ).toBe('Missing Identifier Value.');
  });

  test('a complete FPS account passes', () => {
    expect(checkHkQrCode({ bank: emvBank(), currency: HKD, qrMethod: 'emv_qr' })).toBeNull();
  });

  test('non-EMV methods are left to the caller', () => {
    expect(
      checkHkQrCode({ bank: emvBank({ proxyType: 'none' }), currency: HKD, qrMethod: 'sepa_qr' }),
    ).toBeNull();
  });
});

describe('proxy type constraint (_check_hk_proxy, res_bank.py:16-27)', () => {
  const accepted: readonly (readonly [string | null, string | null])[] = [
    ['none', null],
    [null, null],
    ['id', '1234567'],
    ['mobile', '+852-67891234'],
    ['email', 'a@b.co'],
  ];
  for (const [proxyType, proxyValue] of accepted) {
    test(`accepts ${String(proxyType)}`, () => {
      expect(
        checkHkProxy({ countryCode: 'HK', proxyType, proxyValue, accountNumber: '1' }),
      ).toBeNull();
    });
  }

  test('rejects another selection for a HK account', () => {
    expect(
      checkHkProxy({
        countryCode: 'HK',
        proxyType: 'iban',
        proxyValue: null,
        accountNumber: '123',
      }),
    ).toBe(
      'The FPS Type must be either ID, Mobile or Email to generate a FPS QR code for account number 123.',
    );
  });

  test('FPS id length is 7 or 9 code points', () => {
    for (const value of ['1234567', '123456789']) {
      expect(checkHkProxy({ countryCode: 'HK', proxyType: 'id', proxyValue: value })).toBeNull();
    }
    for (const value of [null, '', '123456', '12345678', '1234567890']) {
      expect(checkHkProxy({ countryCode: 'HK', proxyType: 'id', proxyValue: value })).toBe(
        'Invalid FPS ID! Please enter a valid FPS ID with length 7 or 9 for account number False.',
      );
    }
  });

  test('mobile numbers are +country-digits-digits', () => {
    for (const value of ['+852-67891234', '+1-123456', '+852-123456789012']) {
      expect(
        checkHkProxy({ countryCode: 'HK', proxyType: 'mobile', proxyValue: value }),
      ).toBeNull();
    }
    // Python \d matches any Unicode decimal digit; the port keeps that.
    expect(
      checkHkProxy({ countryCode: 'HK', proxyType: 'mobile', proxyValue: '+٨٥٢-٦٧٨٩١٢٣٤' }),
    ).toBeNull();
    for (const value of [null, '', '67891234', '+852-123', '+852-1234567890123']) {
      expect(checkHkProxy({ countryCode: 'HK', proxyType: 'mobile', proxyValue: value })).toBe(
        'Invalid Mobile! Please enter a valid mobile number with format +852-67891234 for account number False.',
      );
    }
  });

  test('email addresses use the single_email_re pattern', () => {
    for (const value of ['a@b.co', 'first.last+tag@sub.example.hk']) {
      expect(checkHkProxy({ countryCode: 'HK', proxyType: 'email', proxyValue: value })).toBeNull();
    }
    for (const value of [null, '', 'not-an-email', 'a@b', 'a b@c.de']) {
      expect(checkHkProxy({ countryCode: 'HK', proxyType: 'email', proxyValue: value })).toBe(
        'Invalid Email! Please enter a valid email address for account number False.',
      );
    }
  });

  test('ignores non-HK accounts', () => {
    expect(
      checkHkProxy({
        countryCode: 'US',
        proxyType: 'iban',
        proxyValue: null,
        accountNumber: '123',
      }),
    ).toBeNull();
  });
});

describe('HK compute hooks (res_bank.py:29-43)', () => {
  test('EMV QR name, country proxy keys and display setting', () => {
    expect(emvQrCodeName('HK')).toBe('FPS QR Code');
    expect(emvQrCodeName('VN')).toBeUndefined();
    expect(countryProxyKeys('HK')).toBe('id,mobile,email');
    expect(countryProxyKeys('VN')).toBe('');
    expect(displayQrSetting('HK')).toBe(true);
    expect(displayQrSetting('VN')).toBe(false);
  });
});
