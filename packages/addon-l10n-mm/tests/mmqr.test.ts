import { describe, expect, test } from 'bun:test';

import {
  buildMmEmvQrPayload,
  checkMmProxy,
  checkMmQrCode,
  countryProxyKeys,
  displayQrSetting,
  emvQrCodeName,
  mmQrCodeValsList,
  mmQrErrorMessage,
  type MmPartnerBank,
} from '@odoo/addon-l10n-mm';

// The two Myanmar Unicode constants of l10n_mm/tests/test_l10n_mm_emv_qr.py:7-8.
const MERCHANT_NAME_MM = 'ကုမ္ပဏီ';
const MERCHANT_CITY_MM = 'ရန်ကုန်';

const MMK = { name: 'MMK', rounding: 0.01 };
const USD = { name: 'USD', rounding: 0.01 };

/** The bank account of the Odoo test setUpClass (test_l10n_mm_emv_qr.py:26-35). */
const bank = (overrides: Partial<MmPartnerBank> = {}): MmPartnerBank => ({
  countryCode: 'MM',
  accountNumber: '123456789012345678',
  proxyType: 'merchant_id',
  proxyValue: '1234567890123456',
  merchantName: MERCHANT_NAME_MM,
  merchantCity: MERCHANT_CITY_MM,
  includeReference: true,
  partner: { name: 'company_1_data', city: 'Yangon' },
  ...overrides,
});

const payload = (
  overrides: Partial<MmPartnerBank> = {},
  freeCommunication: string | null = 'INV/TEST/0001',
): string =>
  buildMmEmvQrPayload({
    bank: bank(overrides),
    amount: 100,
    currency: MMK,
    freeCommunication,
    structuredCommunication: null,
  });

describe('buildMmEmvQrPayload (l10n_mm/models/res_bank.py)', () => {
  test('matches the whole MMQR payload vector of test_emv_qr_vals', () => {
    // test_l10n_mm_emv_qr.py:85-100, transcribed with its own comments.
    expect(payload()).toBe(
      '000201' + // Payload Format Indicator
        '010212' + // Point of Initiation Method
        '26480015com.mmqrpay.www' + // Merchant Account Information: GUID
        '01151234567890123450206000000' + // Merchant ID and Terminal ID
        '52040000' + // Merchant Category Code
        '5303104' + // Transaction Currency: MMK
        '5403100' + // Transaction Amount
        '5802MM' + // Country Code
        '5914company_1_data' + // Merchant Name
        '6006Yangon' + // Merchant City
        '62170513INV/TEST/0001' + // Additional Data Field: Reference Label
        `64280002MY0107${MERCHANT_NAME_MM}0207${MERCHANT_CITY_MM}` + // Language Template
        '63045B15', // CRC16
    );
  });

  test('only the first 15 digits of the 16-digit Merchant ID are populated', () => {
    // test_l10n_mm_emv_qr.py:101-102.
    expect(payload()).not.toContain('1234567890123456');
    expect(payload()).toContain('0115123456789012345');
  });

  test('falls back to the default terminal id and the account holder city', () => {
    // test_emv_qr_optional_vals, test_l10n_mm_emv_qr.py:106-112.
    const qrVals = payload({ terminalId: null, merchantCity: null });
    expect(qrVals).toContain('0206000000');
    expect(qrVals).toContain(`0002MY0107${MERCHANT_NAME_MM}0206Yangon`);
  });

  test('the merchant city is optional, unlike the language and name', () => {
    // test_l10n_mm_emv_qr.py:114-116: an empty city omits sub-field 02.
    expect(
      payload({ merchantCity: null, partner: { name: 'company_1_data', city: null } }),
    ).toContain(`64170002MY0107${MERCHANT_NAME_MM}`);
  });

  test('the reference label is capped at 25 code points', () => {
    // test_l10n_mm_emv_qr.py:118-120.
    expect(payload({}, 'INV/2026/00001/A-VERY-LONG-REFERENCE')).toContain(
      '62290525INV/2026/00001/A-VERY-LON',
    );
  });

  test('no reference label is added without include_reference', () => {
    // Base _get_qr_code_vals_list only calls the hook when include_reference.
    expect(payload({ includeReference: false })).not.toContain('6217');
  });

  test('a terminal id is serialized in full, and a 25-digit one fits', () => {
    expect(payload({ terminalId: '123' })).toContain('0203123');
    expect(payload({ terminalId: '9'.repeat(25) })).toContain(`0225${'9'.repeat(25)}`);
  });

  test('prefers structured over free communication', () => {
    const qrVals = buildMmEmvQrPayload({
      bank: bank(),
      amount: 100,
      currency: MMK,
      freeCommunication: 'FREE',
      structuredCommunication: 'STRUCTURED',
    });
    expect(qrVals).toContain('0510STRUCTURED');
    expect(qrVals).not.toContain('FREE');
  });

  test('appends tag 64 only for MM accounts', () => {
    const tags = (countryCode: string): (number | null)[] =>
      mmQrCodeValsList({
        bank: bank({ countryCode }),
        amount: 100,
        currency: MMK,
        freeCommunication: 'INV/TEST/0001',
      }).map(([tag]) => tag);
    expect(tags('MM')).toEqual([0, 1, 26, 52, 53, 54, 58, 59, 60, 62, 64]);
    expect(tags('VN')).toEqual([0, 1, null, 52, 53, 54, 58, 59, 60, 62]);
  });

  test('a zero amount is omitted', () => {
    const amount = mmQrCodeValsList({ bank: bank(), amount: 0, currency: MMK }).find(
      ([tag]) => tag === 54,
    );
    expect(amount?.[1]).toBeNull();
  });
});

describe('MM QR error messages and checks', () => {
  test('_get_error_messages_for_qr requires MMK for an MM account', () => {
    // res_bank.py:91-97.
    expect(mmQrErrorMessage({ bank: bank(), currency: USD, qrMethod: 'emv_qr' })).toBe(
      "Can't generate an MMQR code with a currency other than MMK.",
    );
    expect(mmQrErrorMessage({ bank: bank(), currency: MMK, qrMethod: 'emv_qr' })).toBeNull();
  });

  test('_get_error_messages_for_qr delegates a non-MM account to the base', () => {
    expect(
      mmQrErrorMessage({ bank: bank({ countryCode: 'VN' }), currency: USD, qrMethod: 'emv_qr' }),
    ).toBe('No EMV QR Code is available for the country of the account 123456789012345678.');
  });

  test('_check_for_qr_code_errors checks the merchant id type first', () => {
    // res_bank.py:100-102.
    expect(
      checkMmQrCode({ bank: bank({ proxyType: null }), currency: MMK, qrMethod: 'emv_qr' }),
    ).toBe('The account identifier type of an MMQR code must be a Merchant ID.');
  });

  test('_check_for_qr_code_errors checks the Myanmar merchant name second', () => {
    // res_bank.py:103-104.
    expect(
      checkMmQrCode({ bank: bank({ merchantName: null }), currency: MMK, qrMethod: 'emv_qr' }),
    ).toBe('Missing Merchant Name (Myanmar Unicode).');
  });

  test('_check_for_qr_code_errors keeps the base checks after the MM ones', () => {
    // account_qr_code_emv/res_bank.py:136-146.
    expect(
      checkMmQrCode({
        bank: bank({ partner: { name: 'company_1_data', city: null } }),
        currency: MMK,
        qrMethod: 'emv_qr',
      }),
    ).toBe('Missing Merchant City.');
    expect(
      checkMmQrCode({ bank: bank({ proxyValue: null }), currency: MMK, qrMethod: 'emv_qr' }),
    ).toBe('Missing Identifier Value.');
    expect(checkMmQrCode({ bank: bank(), currency: MMK, qrMethod: 'emv_qr' })).toBeNull();
  });

  test('a non-EMV method skips every check', () => {
    expect(
      checkMmQrCode({ bank: bank({ proxyType: null }), currency: MMK, qrMethod: 'sepa' }),
    ).toBeNull();
  });
});

describe('_check_mm_proxy constraint (res_bank.py:31-43)', () => {
  const proxy = (overrides: Partial<Parameters<typeof checkMmProxy>[0]> = {}) =>
    checkMmProxy({
      countryCode: 'MM',
      proxyType: 'merchant_id',
      proxyValue: '1234567890123456',
      ...overrides,
    });

  test('accepts the merchant id type with 16 digits and no terminal id', () => {
    expect(proxy()).toBeNull();
  });

  test('accepts none and an unset type', () => {
    expect(proxy({ proxyType: 'none', proxyValue: null })).toBeNull();
    expect(proxy({ proxyType: null, proxyValue: null })).toBeNull();
  });

  test('rejects another identifier type', () => {
    expect(proxy({ proxyType: 'bank_acc' })).toBe(
      'The account identifier type of an MMQR code must be a Merchant ID.',
    );
  });

  test('rejects a Merchant ID that is not 16 digits long', () => {
    // test_mm_proxy_constraints, test_l10n_mm_emv_qr.py:148-149.
    expect(proxy({ proxyValue: '123456789012345' })).toBe(
      'The Merchant ID of an MMQR code must be 16 digits long.',
    );
  });

  test('rejects a Merchant ID containing non-digits', () => {
    // test_l10n_mm_emv_qr.py:151-152.
    expect(proxy({ proxyValue: '12345678901234AB' })).toBe(
      'The Merchant ID of an MMQR code must only contain digits.',
    );
  });

  test('rejects a terminal id longer than 25 digits', () => {
    // test_l10n_mm_emv_qr.py:154-155.
    expect(proxy({ terminalId: '0'.repeat(26) })).toBe(
      'The Terminal ID of an MMQR code must be at most 25 digits long.',
    );
    expect(proxy({ terminalId: '0'.repeat(25) })).toBeNull();
    expect(proxy({ terminalId: '12a' })).toBe(
      'The Terminal ID of an MMQR code must be at most 25 digits long.',
    );
  });

  test('a non-MM account has no MM constraint', () => {
    expect(proxy({ countryCode: 'VN', proxyType: 'atm_card', proxyValue: 'x' })).toBeNull();
  });
});

describe('country helpers', () => {
  test('_get_emv_qr_code_names names the MMQR code for MM only', () => {
    // res_bank.py:45-47.
    expect(emvQrCodeName('MM')).toBe('MMQR Code');
    expect(emvQrCodeName('VN')).toBeUndefined();
    expect(emvQrCodeName(null)).toBeUndefined();
  });

  test('_compute_country_proxy_keys enables merchant_id for MM only', () => {
    // res_bank.py:49-53.
    expect(countryProxyKeys('MM')).toBe('merchant_id');
    expect(countryProxyKeys('VN')).toBe('');
    expect(countryProxyKeys(null)).toBe('');
  });

  test('_compute_display_qr_setting shows the settings for MM only', () => {
    // res_bank.py:55-59.
    expect(displayQrSetting('MM')).toBe(true);
    expect(displayQrSetting('VN')).toBe(false);
    expect(displayQrSetting(null)).toBe(false);
  });
});
