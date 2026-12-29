import { describe, expect, test } from 'bun:test';

import {
  checkGelatoAddressCompleteness,
  checkGelatoAddressLength,
  prepareGelatoAddressPayload,
  splitPartnerName,
  validateGelatoAddress,
} from '../index';

import type { GelatoAddress } from '../index';

// Odoo source: odoo-old/addons/sale_gelato/models/res_partner.py:13-88 and
// payment/utils.py:231-242. The Odoo tests test_incomplete_partner_address_prevents_delivery
// and test_prevent_confirming_gelato_so_with_too_long_partner_address assert the
// ValidationError; here its message is returned.

const baseAddress: GelatoAddress = {
  name: 'Jane Doe',
  street: 'Main Street 1',
  street2: null,
  city: 'Leuven',
  zip: '3001',
  countryCode: 'BE',
  email: 'jane@example.com',
  phone: '123456',
  stateCode: 'VBR',
  commercialCompanyName: 'Acme',
};

const address = (patch: Partial<GelatoAddress>): GelatoAddress => ({ ...baseAddress, ...patch });

describe('checkGelatoAddressCompleteness', () => {
  test('a complete address has no error (res_partner.py:22-43)', () => {
    expect(checkGelatoAddressCompleteness(baseAddress)).toBeNull();
  });

  test('a missing street is named (test_incomplete_partner_address_prevents_delivery)', () => {
    expect(checkGelatoAddressCompleteness(address({ street: null }))).toBe(
      'The following required address fields are missing: Street',
    );
  });

  test('a zip is required only outside COUNTRIES_WITHOUT_ZIPCODE', () => {
    expect(checkGelatoAddressCompleteness(address({ zip: null }))).toBe(
      'The following required address fields are missing: Zip',
    );
    expect(checkGelatoAddressCompleteness(address({ countryCode: 'AE', zip: null }))).toBeNull();
  });

  test('the missing fields keep the source order, zip last', () => {
    expect(
      checkGelatoAddressCompleteness(
        address({
          name: null,
          street: null,
          city: null,
          countryCode: null,
          email: null,
          zip: null,
        }),
      ),
    ).toBe(
      'The following required address fields are missing: City, Country, Email, Name, Street, Zip',
    );
  });

  test('empty strings count as missing, like Odoo False', () => {
    expect(checkGelatoAddressCompleteness(address({ city: '' }))).toBe(
      'The following required address fields are missing: City',
    );
  });
});

describe('checkGelatoAddressLength', () => {
  test('the limits are per field (res_partner.py:45-64)', () => {
    expect(checkGelatoAddressLength(address({ street: 'S'.repeat(35) }))).toBeNull();
    expect(checkGelatoAddressLength(address({ street: 'S'.repeat(36) }))).toBe(
      'The following address fields are too long: Street (max 35 characters)',
    );
  });

  test('the exceeding fields keep the max_address_lengths order', () => {
    expect(
      checkGelatoAddressLength(
        address({ street: 'S'.repeat(36), city: 'C'.repeat(31), phone: '1'.repeat(26) }),
      ),
    ).toBe(
      'The following address fields are too long: Street (max 35 characters), City (max 30 characters), Phone (max 25 characters)',
    );
  });

  test('the length is counted in code points, like Python len()', () => {
    expect(checkGelatoAddressLength(address({ street: '😀'.repeat(35) }))).toBeNull();
    expect(checkGelatoAddressLength(address({ street: '😀'.repeat(36) }))).toBe(
      'The following address fields are too long: Street (max 35 characters)',
    );
  });
});

describe('validateGelatoAddress', () => {
  test('completeness is checked before lengths (res_partner.py:13-20)', () => {
    expect(validateGelatoAddress(address({ name: null, street: 'S'.repeat(36) }))).toBe(
      'The following required address fields are missing: Name',
    );
    expect(validateGelatoAddress(address({ street: 'S'.repeat(36) }))).toBe(
      'The following address fields are too long: Street (max 35 characters)',
    );
  });
});

describe('splitPartnerName', () => {
  test('the last word is the last name (payment/utils.py:231-242)', () => {
    expect(splitPartnerName('Jane Doe')).toEqual(['Jane', 'Doe']);
    expect(splitPartnerName('Jane Mary Doe')).toEqual(['Jane Mary', 'Doe']);
    expect(splitPartnerName('Cher')).toEqual(['Cher', '']);
    expect(splitPartnerName('  Jane   Doe  ')).toEqual(['Jane', 'Doe']);
  });

  test('an empty name raises like parts[-1]', () => {
    expect(() => splitPartnerName('')).toThrow('parts[-1]');
  });
});

describe('prepareGelatoAddressPayload', () => {
  test('the payload mirrors res_partner.py:66-88', () => {
    expect(prepareGelatoAddressPayload(address({ name: 'Jane Mary Doe' }))).toEqual({
      companyName: 'Acme',
      firstName: 'Jane Mary',
      lastName: 'Doe',
      addressLine1: 'Main Street 1',
      addressLine2: null,
      state: 'VBR',
      city: 'Leuven',
      postCode: '3001',
      country: 'BE',
      email: 'jane@example.com',
      phone: '123456',
    });
  });

  test('the company name is cut at 60, names at 25', () => {
    const payload = prepareGelatoAddressPayload(
      address({
        name: `${'F'.repeat(30)} Last`,
        commercialCompanyName: 'C'.repeat(61),
      }),
    );
    expect(payload.companyName).toBe('C'.repeat(60));
    expect(payload.firstName).toBe('F'.repeat(25));
    expect(payload.lastName).toBe('Last');
  });

  test('the first name falls back to the last name', () => {
    const payload = prepareGelatoAddressPayload(address({ name: 'Doe' }));
    expect(payload.firstName).toBe('Doe');
    expect(payload.lastName).toBe('');
  });

  test('an empty phone is an empty string, not null', () => {
    expect(prepareGelatoAddressPayload(address({ phone: null })).phone).toBe('');
  });

  test('the truncation counts code points', () => {
    const payload = prepareGelatoAddressPayload(
      address({ commercialCompanyName: '😀'.repeat(61) }),
    );
    expect([...payload.companyName]).toHaveLength(60);
  });
});
