import { describe, expect, test } from 'bun:test';

import {
  PHONE_INVALID_MESSAGE,
  TAX_ID_INVALID_MESSAGE,
  reformatPhoneNumber,
  validateAddressValues,
  type AddressValidationInput,
} from '@odoo/addon-l10n-tw-edi-ecpay-website-sale';

const company = {
  merchantId: '1234',
  hashKey: 'aaBBccDDeeFFggHH',
  hashIv: 'bbCCDDeeFFggHHaa',
  fiscalCountryCode: 'TW',
};

function input(overrides: Partial<AddressValidationInput> = {}): AddressValidationInput {
  return {
    addressType: 'billing',
    company,
    addressValues: {},
    taxIdIsValid: true,
    ...overrides,
  };
}

describe('reformatPhoneNumber', () => {
  test('a leading + and the country prefix become 0', () => {
    // account_move.py:381-411 examples.
    expect(reformatPhoneNumber('+1 555-123-4567')).toBe('05551234567');
    expect(reformatPhoneNumber('+886 123 456 789')).toBe('0123456789');
  });

  test('without a leading + only non digits and + are removed', () => {
    expect(reformatPhoneNumber('(555) 123 4567')).toBe('5551234567');
    // The + is kept on purpose; the caller's full match rejects it.
    expect(reformatPhoneNumber('123+456+789')).toBe('123+456+789');
  });
});

describe('validateAddressValues', () => {
  test('the invalid phone tour value adds the phone error', () => {
    // test_validate_customer_info_error: phone 123+456+789.
    const result = validateAddressValues({}, input({ addressValues: { phone: '123+456+789' } }));
    expect([...result.invalidFields]).toEqual(['phone']);
    expect(result.missingFields.size).toBe(0);
    expect(result.errorMessages).toEqual([PHONE_INVALID_MESSAGE]);
  });

  test('a valid phone adds nothing', () => {
    const result = validateAddressValues(
      {},
      input({ addressValues: { phone: '+886 123 456 789' } }),
    );
    expect(result.invalidFields.size).toBe(0);
    expect(result.errorMessages).toEqual([]);
  });

  test('a B2B address without a VAT is missing and invalid', () => {
    const result = validateAddressValues(
      {},
      input({
        addressValues: { parentName: 'Test Company' },
        taxIdIsValid: false,
      }),
    );
    expect([...result.missingFields]).toEqual(['vat']);
    expect([...result.invalidFields]).toEqual(['vat']);
    expect(result.errorMessages).toEqual([TAX_ID_INVALID_MESSAGE]);
  });

  test('a B2B VAT ECPay rejects is invalid but not missing', () => {
    // test_validate_customer_info_error: vat 123456789 and the mock answers RtnCode 0.
    const result = validateAddressValues(
      {},
      input({
        addressValues: { parentName: 'Test Company', vat: '123456789' },
        taxIdIsValid: false,
      }),
    );
    expect(result.missingFields.size).toBe(0);
    expect([...result.invalidFields]).toEqual(['vat']);
    expect(result.errorMessages).toEqual([TAX_ID_INVALID_MESSAGE]);
  });

  test('a B2B address with an accepted VAT adds nothing', () => {
    const result = validateAddressValues(
      {},
      input({ addressValues: { parentName: 'Test Company', vat: '24153791' } }),
    );
    expect(result.invalidFields.size).toBe(0);
    expect(result.missingFields.size).toBe(0);
    expect(result.errorMessages).toEqual([]);
  });

  test('only billing addresses of a TW ECPay company are checked', () => {
    const values = {
      addressValues: { phone: '123+456+789', parentName: 'Test Company' },
      taxIdIsValid: false,
    };
    expect(
      validateAddressValues({}, input({ ...values, addressType: 'delivery' })).errorMessages,
    ).toEqual([]);
    expect(
      validateAddressValues(
        {},
        input({ ...values, company: { ...company, fiscalCountryCode: 'VN' } }),
      ).errorMessages,
    ).toEqual([]);
    expect(
      validateAddressValues({}, input({ ...values, company: { merchantId: '1234' } }))
        .errorMessages,
    ).toEqual([]);
  });

  test('the base sets and messages are copied, not mutated', () => {
    const invalidFields = new Set(['name']);
    const errorMessages = ['base error'];
    const result = validateAddressValues(
      { invalidFields, missingFields: new Set(), errorMessages },
      input({ addressValues: { phone: '123+456+789' } }),
    );
    expect([...result.invalidFields]).toEqual(['name', 'phone']);
    expect(result.errorMessages).toEqual(['base error', PHONE_INVALID_MESSAGE]);
    expect([...invalidFields]).toEqual(['name']);
    expect(errorMessages).toEqual(['base error']);
  });
});
