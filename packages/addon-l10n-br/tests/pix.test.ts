import { describe, expect, test } from 'bun:test';

import {
  BR_PROXY_TYPES,
  brAdditionalDataField,
  brCountryProxyKeys,
  brDisplayQrSetting,
  brEmvQrCodeName,
  brMerchantAccountInfo,
  brQrCodeErrors,
  brQrCodeValsList,
  brQrErrorMessage,
  brQrVals,
  checkBrProxy,
  floatRepr,
  floatRound,
  normalizeEmail,
  type BrBank,
} from '@odoo/addon-l10n-br';

// Vectors from odoo-old/addons/l10n_br/tests/test_l10n_br_pix.py. The company
// partner in AccountTestInvoicingCommon is "Company1Data" with no city.
const RANDOM_KEY = '71d6c6e1-64ea-4a11-9560-a10870c40ca2';
const currency = { name: 'BRL', rounding: 0.01 };
const bank: BrBank = {
  countryCode: 'BR',
  accountNumber: '123456789012345678',
  partner: { name: 'Company1Data', city: null },
  proxyType: 'br_random',
  proxyValue: RANDOM_KEY,
  includeReference: true,
};

function qrVals(overrides: Partial<Parameters<typeof brQrVals>[0]> = {}): string {
  return brQrVals({
    bank,
    amount: 12.3,
    currency,
    freeCommunication: 'NFe TÉST 0001',
    structuredCommunication: null,
    qrMethod: 'emv_qr',
    ...overrides,
  }) as string;
}

describe('Pix QR payload', () => {
  test('Odoo test_get_qr_vals vector', () => {
    expect(qrVals()).toBe(
      '00020101021226580014br.gov.bcb.pix013671d6c6e1-64ea-4a11-9560-a10870c40ca2520400005303986540512.305802BR5912COMPANY1DATA62150511NFeTEST00016304A5C7',
    );
  });

  test('Odoo test_get_qr_vals_without_reference vector', () => {
    expect(qrVals({ bank: { ...bank, includeReference: false } })).toBe(
      '00020101021226580014br.gov.bcb.pix013671d6c6e1-64ea-4a11-9560-a10870c40ca2520400005303986540512.305802BR5912COMPANY1DATA62070503***6304F1E4',
    );
  });

  test('Odoo test_get_qr_vals_company_with_emoji vector', () => {
    expect(
      qrVals({
        bank: {
          ...bank,
          includeReference: false,
          partner: { name: 'Company with émoji 😇', city: null },
        },
      }),
    ).toBe(
      '00020101021226580014br.gov.bcb.pix013671d6c6e1-64ea-4a11-9560-a10870c40ca2520400005303986540512.305802BR5919COMPANY WITH EMOJI 62070503***63043984',
    );
  });

  test('amount keeps two decimals and a zero amount is omitted', () => {
    const vals = brQrCodeValsList({ bank, amount: 12.3, currency });
    expect(vals[5]).toEqual([54, '12.30']);
    const zero = brQrCodeValsList({ bank, amount: 0, currency });
    expect(zero[5]).toEqual([54, null]);
  });

  test('merchant account info carries the Pix GUI and key', () => {
    expect(brMerchantAccountInfo(bank)).toEqual([26, `0014br.gov.bcb.pix0136${RANDOM_KEY}`]);
    expect(brMerchantAccountInfo({ ...bank, countryCode: 'US' })).toBeNull();
  });

  test('non-EMV method returns null', () => {
    expect(qrVals({ qrMethod: 'sepa_qr' })).toBeNull();
  });
});

describe('Pix helper values', () => {
  test('floatRound and floatRepr are Odoo HALF-UP', () => {
    expect(floatRound(12.345, 2)).toBe(12.35);
    expect(floatRound(1.005, 2)).toBe(1.01);
    expect(floatRound(2.675, 2)).toBe(2.68);
    expect(floatRepr(12.3, 2)).toBe('12.30');
    expect(floatRepr(0.005, 2)).toBe('0.01');
  });

  test('proxy types, names and settings', () => {
    expect(BR_PROXY_TYPES).toEqual(['email', 'mobile', 'br_cpf_cnpj', 'br_random']);
    expect(brEmvQrCodeName('BR')).toBe('Pix QR Code');
    expect(brEmvQrCodeName('US')).toBeUndefined();
    expect(brCountryProxyKeys('BR', 'iban')).toBe('email,mobile,br_cpf_cnpj,br_random');
    expect(brCountryProxyKeys('US', 'iban')).toBe('iban');
    expect(brDisplayQrSetting('BR', false)).toBe(true);
    expect(brDisplayQrSetting('US', false)).toBe(false);
    // The base QR builder accent-folds first; called directly, É is not allowed.
    expect(brAdditionalDataField('NFe TÉST 0001')).toBe('0510NFeTST0001');
    expect(brAdditionalDataField('NFe TEST 0001')).toBe('0511NFeTEST0001');
  });

  test('email normalization keeps one ASCII address', () => {
    expect(normalizeEmail('a@example.com')).toBe('a@example.com');
    expect(normalizeEmail('Name <NaMe@DoMaIn.CoM>')).toBe('name@domain.com');
    expect(normalizeEmail('example.com')).toBeNull();
    expect(normalizeEmail('a@example.com, b@example.com')).toBeNull();
  });
});

describe('Pix validation messages', () => {
  test('checkBrProxy mirrors _check_br_proxy', () => {
    expect(checkBrProxy(bank)).toBeNull();
    expect(checkBrProxy({ ...bank, proxyType: 'none' })).toBeNull();
    expect(checkBrProxy({ ...bank, countryCode: 'US', proxyType: 'iban' })).toBeNull();
    expect(
      checkBrProxy({
        countryCode: 'BR',
        proxyType: 'iban',
        proxyValue: 'x',
      }),
    ).toBe(
      'The account identifier type must be Email Address, Mobile Number, CPF/CNPJ (BR) or Random Key (BR) for Pix code generation.',
    );
    expect(checkBrProxy({ ...bank, proxyType: 'email', proxyValue: 'example.com' })).toBe(
      'example.com is not a valid email.',
    );
    expect(checkBrProxy({ ...bank, proxyType: 'email', proxyValue: 'a@example.com' })).toBeNull();
    expect(checkBrProxy({ ...bank, proxyType: 'br_cpf_cnpj', proxyValue: '444444321' })).toBe(
      "444444321 is not a valid CPF or CNPJ (don't include periods or dashes).",
    );
    expect(checkBrProxy({ ...bank, proxyType: 'br_cpf_cnpj', proxyValue: '390.533.447-05' })).toBe(
      "390.533.447-05 is not a valid CPF or CNPJ (don't include periods or dashes).",
    );
    expect(
      checkBrProxy({ ...bank, proxyType: 'br_cpf_cnpj', proxyValue: '00740886967' }),
    ).toBeNull();
    expect(checkBrProxy({ ...bank, proxyType: 'mobile', proxyValue: '+5561912345678' })).toBeNull();
    expect(checkBrProxy({ ...bank, proxyType: 'mobile', proxyValue: '061912345678' })).toBe(
      'The mobile number 061912345678 is invalid. It must start with +55, contain a 2 digit territory or state code followed by a 9 digit number.',
    );
    expect(checkBrProxy({ ...bank, proxyType: 'br_random', proxyValue: 'not a random key' })).toBe(
      'The random key not a random key is invalid, the format looks like this: 71d6c6e1-64ea-4a11-9560-a10870c40ca2',
    );
  });

  test('QR error messages', () => {
    expect(brQrErrorMessage('emv_qr', bank, 'BRL')).toBeNull();
    expect(brQrErrorMessage('emv_qr', bank, 'USD')).toBe(
      "Can't generate a Pix QR code with a currency other than BRL.",
    );
    expect(brQrErrorMessage('emv_qr', { ...bank, countryCode: 'US' }, 'USD')).toBe(
      'No EMV QR Code is available for the country of the account 123456789012345678.',
    );
  });

  test('QR code checks', () => {
    expect(
      brQrCodeErrors({
        qrMethod: 'emv_qr',
        bank: { ...bank, proxyType: 'none', displayName: 'Bank 1' },
      }),
    ).toBe(
      'To generate a Pix code the account identifier type for Bank 1 must be Email Address, Mobile Number, CPF/CNPJ (BR) or Random Key (BR).',
    );
    expect(
      brQrCodeErrors({
        qrMethod: 'emv_qr',
        bank: { ...bank, partner: { name: 'Company1Data', city: null } },
      }),
    ).toBe('Missing Merchant City.');
  });
});
