import { describe, expect, test } from 'bun:test';

import {
  PhoneValidationError,
  type PhoneNumberProvider,
  companionPhoneFields,
  formatPhone,
  formatPhoneForDisplay,
  formatPhoneNumber,
  getRegionData,
} from '../index';
import { type FakeParsedPhone, createFakeProvider } from './fake-provider';

// Odoo 20 source: odoo-old/addons/phone_validation.
//   tools/phone_validation.py phone_parse :20-70, phone_format :72-111,
//     phone_get_region_data_for_number :113-131
//   models/models.py _phone_format_number :98-116, _phone_get_formatted :118-131,
//     _phone_update_companion_fields :133-145
// Odoo test cases: addons/phone_validation/tests/test_phonenumbers.py
//   test_country_code_falsy, test_phone_format_error,
//   test_get_region_data_for_number (Belgian case only: the fake provider has
//   no per-country national-prefix metadata for the CA/US split).
// The real phonenumbers metadata patches (test_phone_format_e164_brazil,
// test_phone_format_e164_mexico) live behind the provider and are not ported.

const provider: PhoneNumberProvider<FakeParsedPhone> = createFakeProvider();

describe('formatPhone', () => {
  test('a national number is parsed with its country and formatted E164', () => {
    // test_country_code_falsy: '0456998877' + BE + '32' -> '+32456998877'
    expect(formatPhone('0456998877', 'BE', 32, provider, { forceFormat: 'E164' })).toBe(
      '+32456998877',
    );
  });

  test('a national number without a country cannot be parsed', () => {
    // test_country_code_falsy: no country code -> UserError
    expect(() => formatPhone('0456998877', null, 32, provider, { forceFormat: 'E164' })).toThrow(
      PhoneValidationError,
    );
  });

  test('an unparsable number raises', () => {
    // test_phone_format_error: 'abc' + BE -> UserError
    expect(() => formatPhone('abc', 'BE', 32, provider)).toThrow(PhoneValidationError);
  });

  test('INTERNATIONAL is forced when the number is from another country', () => {
    expect(formatPhone('0456998877', 'BE', 1, provider, { forceFormat: 'NATIONAL' })).toBe(
      '+32 456998877',
    );
  });

  test('NATIONAL is used when the country matches and no format is forced', () => {
    expect(formatPhone('0456998877', 'BE', 32, provider, { forceFormat: 'NATIONAL' })).toBe(
      '456998877',
    );
  });

  test('INTERNATIONAL is the default format', () => {
    expect(formatPhone('0456998877', 'BE', 32, provider)).toBe('+32 456998877');
  });

  test('RFC3966 is an explicit format', () => {
    expect(formatPhone('0456998877', 'BE', 32, provider, { forceFormat: 'RFC3966' })).toBe(
      'tel:+32-456998877',
    );
  });

  test('a too-long 00 number is retried with a plus prefix', () => {
    expect(formatPhone('0032456998877', 'BE', 32, provider, { forceFormat: 'E164' })).toBe(
      '+32456998877',
    );
  });

  test('a too-long number that cannot be retried still raises', () => {
    expect(() =>
      formatPhone('+324569988771234', 'BE', 32, provider, { forceFormat: 'E164' }),
    ).toThrow(PhoneValidationError);
  });

  test('a failing number is returned unchanged without raiseException', () => {
    expect(formatPhone('abc', 'BE', 32, provider, { raiseException: false })).toBe('abc');
  });
});

describe('formatPhoneNumber', () => {
  test('an empty number stays empty', () => {
    expect(formatPhoneNumber(null, null, provider)).toBeNull();
  });

  test('a formatting failure is null by default', () => {
    // _phone_format_number catches UserError and returns False
    expect(formatPhoneNumber('abc', { code: 'BE', phoneCode: 32 }, provider)).toBeNull();
  });

  test('a formatting failure raises on request', () => {
    expect(() =>
      formatPhoneNumber('abc', { code: 'BE', phoneCode: 32 }, provider, { raiseException: true }),
    ).toThrow(PhoneValidationError);
  });

  test('a valid number is E164 by default', () => {
    expect(formatPhoneNumber('0456998877', { code: 'BE', phoneCode: 32 }, provider)).toBe(
      '+32456998877',
    );
  });
});

describe('formatPhoneForDisplay', () => {
  test('an empty number stays empty', () => {
    expect(formatPhoneForDisplay(null, null, provider)).toBeNull();
  });

  test('a valid number is INTERNATIONAL', () => {
    expect(formatPhoneForDisplay('+32456998877', { code: 'BE', phoneCode: 32 }, provider)).toBe(
      '+32 456998877',
    );
  });

  test('an unformattable number falls back to itself', () => {
    expect(formatPhoneForDisplay('not a phone', { code: 'BE', phoneCode: 32 }, provider)).toBe(
      'not a phone',
    );
  });
});

describe('getRegionData', () => {
  test('a Belgian international number resolves its region data', () => {
    // test_get_region_data_for_number: '+32456998877' -> BE / 456998877 / 32
    expect(getRegionData('+32456998877', provider)).toEqual({
      code: 'BE',
      nationalNumber: '456998877',
      phoneCode: '32',
    });
  });

  test('an unparsable number returns the empty record', () => {
    expect(getRegionData('abc', provider)).toEqual({
      code: '',
      nationalNumber: '',
      phoneCode: '',
    });
  });
});

describe('companionPhoneFields', () => {
  test('each field gets sanitized and formatted companions', () => {
    // _phone_update_companion_fields writes <fname>_sanitized / <fname>_formatted
    expect(companionPhoneFields(['mobile', 'phone'])).toEqual([
      { sanitized: 'mobile_sanitized', formatted: 'mobile_formatted' },
      { sanitized: 'phone_sanitized', formatted: 'phone_formatted' },
    ]);
  });
});
