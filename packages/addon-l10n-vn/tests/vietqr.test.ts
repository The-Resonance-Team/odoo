import { describe, expect, test } from 'bun:test';

import {
  buildVnEmvQrPayload,
  checkVnProxy,
  checkVnQrCode,
  countryProxyKeys,
  displayQrSetting,
  emvQrCodeName,
  removeVietnameseAccents,
  vnQrErrorMessage,
  type VnPartnerBank,
  type VnQrCurrency,
} from '@odoo/addon-l10n-vn';

// Ported from odoo-old/addons/l10n_vn/tests/test_l10n_vn_emv_qr.py
// (Odoo 20 @ 67611077d3ee). Odoo builds these through the ORM; the rewrite
// calls the pure functions with the same field values.
const VND: VnQrCurrency = { name: 'VND', rounding: 1 };
const USD: VnQrCurrency = { name: 'USD', rounding: 0.01 };

/** cls.acc_emv_vn (test file:20-29). */
function emvBank(overrides: Partial<VnPartnerBank> = {}): VnPartnerBank {
  return {
    countryCode: 'VN',
    bankBic: '970422',
    proxyType: 'bank_acc',
    proxyValue: '660704060000129',
    includeReference: true,
    accountNumber: '123456789012345678',
    partner: { name: 'company_1_data', city: 'Vietnam', stateName: null },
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

describe('VietQR payload (test_emv_qr_vals, test file:89-102)', () => {
  test('valid payload is the EMVCo TLV string with the CRC', () => {
    expect(
      buildVnEmvQrPayload({
        bank: emvBank(),
        amount: 100,
        currency: VND,
        freeCommunication: 'INV/TEST/0001',
        structuredCommunication: '',
      }),
    ).toBe(
      '00020101021238590010A0000007270129000697042201156607040600001290208QRIBFTTA52040000530370454031005802VN5914company_1_data6007Vietnam62150811INVTEST000163042656',
    );
  });

  test('accented merchant name is folded (test_emv_qr_vals_with_accent_partner, test file:109-123)', () => {
    expect(
      buildVnEmvQrPayload({
        bank: emvBank({
          partner: { name: 'áÁéÉóÓíÍúÚýÝđĐ', city: 'Vietnam', stateName: null },
        }),
        amount: 100,
        currency: VND,
        freeCommunication: 'INV/TEST/0002',
        structuredCommunication: '',
      }),
    ).toBe(
      '00020101021238590010A0000007270129000697042201156607040600001290208QRIBFTTA52040000530370454031005802VN5914aAeEoOiIuUyYdD6007Vietnam62150811INVTEST00026304E1C2',
    );
  });

  test('removeVietnameseAccents matches test_remove_vietnamese_accents (test file:104-107)', () => {
    const input =
      'áàảãạăắằẳẵặâấầẩẫậÁÀẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬéèẻẽẹêếềểễệÉÈẺẼẸÊẾỀỂỄỆóòỏõọôốồổỗộơớờởỡợÓÒỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢíìỉĩịÍÌỈĨỊúùủũụưứừửữựÚÙỦŨỤƯỨỪỬỮỰýỳỷỹỵÝỲỶỸỴđĐ';
    expect(removeVietnameseAccents(input)).toBe(
      'aaaaaaaaaaaaaaaaaAAAAAAAAAAAAAAAAAeeeeeeeeeeeEEEEEEEEEEEoooooooooooooooooOOOOOOOOOOOOOOOOOiiiiiIIIIIuuuuuuuuuuuUUUUUUUUUUUyyyyyYYYYYdD',
    );
  });

  test('a zero amount at the currency rounding is omitted', () => {
    const payload = buildVnEmvQrPayload({
      bank: emvBank(),
      amount: 0.4,
      currency: VND,
      freeCommunication: 'INV/TEST/0001',
    });
    expect(tlv(payload).has('54')).toBe(false);
  });

  test('structured communication wins over free communication', () => {
    const payload = buildVnEmvQrPayload({
      bank: emvBank(),
      amount: 100,
      currency: VND,
      freeCommunication: 'FREE',
      structuredCommunication: 'STRUCT/1',
    });
    expect(tlv(payload).get('62')).toBe('0807STRUCT1');
  });

  test('each proxy type maps to its VietQR service code', () => {
    const cases = [
      ['merchant_id', 'QRPUSH'],
      ['payment_service', 'QRPUSH'],
      ['atm_card', 'QRIBFTTC'],
      ['bank_acc', 'QRIBFTTA'],
    ] as const;
    for (const [proxyType, service] of cases) {
      const payload = buildVnEmvQrPayload({
        bank: emvBank({ proxyType }),
        amount: 100,
        currency: VND,
      });
      const field = '02' + String(service.length).padStart(2, '0') + service;
      expect(tlv(payload).get('38')?.endsWith(field)).toBe(true);
    }
  });

  test('the VN additional field keeps only its allowed characters', () => {
    const payload = buildVnEmvQrPayload({
      bank: emvBank(),
      amount: 100,
      currency: VND,
      freeCommunication: 'A@B#C&D+E/F-G.H_I J',
    });
    expect(tlv(payload).get('62')).toBe('0814ABCDEF-G.H_I J');
  });

  test('include_reference false omits the additional data field', () => {
    const payload = buildVnEmvQrPayload({
      bank: emvBank({ includeReference: false }),
      amount: 100,
      currency: VND,
      freeCommunication: 'INV/TEST/0001',
    });
    expect(tlv(payload).has('62')).toBe(false);
  });
});

describe('VietQR user errors (test_emv_qr_code_generation, test file:64-87)', () => {
  test('a currency other than VND is rejected', () => {
    expect(vnQrErrorMessage({ bank: emvBank(), currency: USD, qrMethod: 'emv_qr' })).toBe(
      "Can't generate a Vietnamese QR banking code with a currency other than VND.",
    );
  });

  test('a missing bank BIC is rejected', () => {
    expect(
      vnQrErrorMessage({ bank: emvBank({ bankBic: null }), currency: VND, qrMethod: 'emv_qr' }),
    ).toBe(
      'Missing Bank Identifier Code.\nPlease configure the Bank Identifier Code inside the bank settings.',
    );
  });

  test('a missing merchant city and state is rejected', () => {
    const noCity = emvBank({
      partner: { name: 'company_1_data', city: null, stateName: null },
    });
    expect(vnQrErrorMessage({ bank: noCity, currency: VND, qrMethod: 'emv_qr' })).toBeNull();
    expect(checkVnQrCode({ bank: noCity, currency: VND, qrMethod: 'emv_qr' })).toBe(
      'Missing Merchant City or State.',
    );
  });

  test('a state name replaces the missing city', () => {
    const stateOnly = emvBank({
      partner: { name: 'company_1_data', city: null, stateName: 'TP Hải Phòng' },
    });
    expect(checkVnQrCode({ bank: stateOnly, currency: VND, qrMethod: 'emv_qr' })).toBeNull();
    const payload = buildVnEmvQrPayload({ bank: stateOnly, amount: 100, currency: VND });
    expect(tlv(payload).get('60')).toBe('TP Hai Phong');
  });

  test('a bank account without pay-now info is rejected', () => {
    // cls.acc_emv_vn_without_paynow_info (test file:30-34): proxy_type defaults to 'none'.
    const noPaynow = emvBank({
      bankBic: null,
      proxyType: 'none',
      proxyValue: null,
      includeReference: false,
      accountNumber: '1234567890',
    });
    expect(vnQrErrorMessage({ bank: noPaynow, currency: VND, qrMethod: 'emv_qr' })).toContain(
      'Missing Bank Identifier Code.',
    );
    expect(checkVnQrCode({ bank: noPaynow, currency: VND, qrMethod: 'emv_qr' })).toBe(
      'The account identifier type none is not supported for Vietnamese partners. It must be either Merchant ID, ATM Card Number or Bank Account',
    );
  });

  test('an unset proxy type is reported (test_create_payment_with_no_proxy_in_client, test file:125-131)', () => {
    const noProxy = emvBank({ proxyType: null, proxyValue: null, includeReference: false });
    expect(checkVnQrCode({ bank: noProxy, currency: VND, qrMethod: 'emv_qr' })).toBe(
      'Missing Account Identifier Type.',
    );
  });

  test('a missing identifier value is reported', () => {
    expect(
      checkVnQrCode({ bank: emvBank({ proxyValue: null }), currency: VND, qrMethod: 'emv_qr' }),
    ).toBe('Missing Identifier Value.');
  });

  test('non-EMV methods are left to the caller', () => {
    expect(vnQrErrorMessage({ bank: emvBank(), currency: USD, qrMethod: 'sepa_qr' })).toBeNull();
    expect(
      checkVnQrCode({ bank: emvBank({ proxyType: 'none' }), currency: VND, qrMethod: 'sepa_qr' }),
    ).toBeNull();
  });
});

describe('proxy type constraint (_check_vn_proxy, res_bank.py:18-23)', () => {
  for (const proxyType of [
    'merchant_id',
    'payment_service',
    'atm_card',
    'bank_acc',
    'none',
    null,
  ]) {
    test(`accepts ${String(proxyType)}`, () => {
      expect(checkVnProxy({ countryCode: 'VN', proxyType, accountNumber: '1' })).toBeNull();
    });
  }

  test('rejects another selection for a VN account', () => {
    expect(checkVnProxy({ countryCode: 'VN', proxyType: 'iban', accountNumber: '123' })).toBe(
      'The QR Code Type must be either Merchant ID, ATM Card Number or Bank Account to generate a Vietnam Bank QR code for account number 123.',
    );
  });

  test('ignores non-VN accounts', () => {
    expect(checkVnProxy({ countryCode: 'US', proxyType: 'iban', accountNumber: '123' })).toBeNull();
  });
});

describe('VN compute hooks (res_bank.py:25-38)', () => {
  test('EMV QR name, country proxy keys and display setting', () => {
    expect(emvQrCodeName('VN')).toBe('VietQR Code');
    expect(emvQrCodeName('US')).toBeUndefined();
    expect(countryProxyKeys('VN')).toBe('merchant_id,payment_service,atm_card,bank_acc');
    expect(countryProxyKeys('US')).toBe('');
    expect(displayQrSetting('VN')).toBe(true);
    expect(displayQrSetting('US')).toBe(false);
  });
});
