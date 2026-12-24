import { describe, expect, test } from 'bun:test';

import {
  computeSnailmailAddressFormat,
  computeSnailmailCountryName,
  extractLetterAddressValues,
  LETTER_ADDRESS_UPDATE_STATES,
  SNAILMAIL_LETTER_ADDRESS_FIELDS,
} from '@odoo/addon-snailmail';

const FALLBACK_FORMAT =
  '%(street)s\n%(street2)s\n%(city)s %(state_code)s %(zip)s\n%(country_name)s';

// Source: odoo-old/addons/snailmail/models/res_partner.py:12-50.
describe('computeSnailmailCountryName', () => {
  // :28-37.
  test('returns the English Snailmail name while rendering a letter', () => {
    expect(
      computeSnailmailCountryName({
        snailmailLayout: true,
        countryCode: 'DE',
        fallback: 'Allemagne',
      }),
    ).toBe('Germany');
  });

  test('keeps the fallback outside the Snailmail layout', () => {
    expect(
      computeSnailmailCountryName({
        snailmailLayout: false,
        countryCode: 'DE',
        fallback: 'Allemagne',
      }),
    ).toBe('Allemagne');
  });

  test('keeps the fallback for an unknown or missing country code', () => {
    expect(
      computeSnailmailCountryName({
        snailmailLayout: true,
        countryCode: 'ZZ',
        fallback: 'Unknown',
      }),
    ).toBe('Unknown');
    expect(
      computeSnailmailCountryName({ snailmailLayout: true, countryCode: null, fallback: 'None' }),
    ).toBe('None');
  });
});

describe('computeSnailmailAddressFormat', () => {
  // :39-50.
  test('Germany puts both street lines on one line', () => {
    expect(
      computeSnailmailAddressFormat({
        snailmailLayout: true,
        countryCode: 'DE',
        street2: 'OT Nebenort',
        fallbackFormat: FALLBACK_FORMAT,
      }),
    ).toBe('%(street)s // %(street2)s\n%(zip)s %(city)s\n%(country_name)s');
  });

  test('Germany without street2 keeps a single street placeholder', () => {
    expect(
      computeSnailmailAddressFormat({
        snailmailLayout: true,
        countryCode: 'DE',
        street2: null,
        fallbackFormat: FALLBACK_FORMAT,
      }),
    ).toBe('%(street)s\n%(zip)s %(city)s\n%(country_name)s');
  });

  test('another country with street2 joins street and street2', () => {
    expect(
      computeSnailmailAddressFormat({
        snailmailLayout: true,
        countryCode: 'BE',
        street2: 'Bus 3',
        fallbackFormat: FALLBACK_FORMAT,
      }),
    ).toBe('%(street)s, %(street2)s\n%(city)s %(state_code)s %(zip)s\n%(country_name)s');
  });

  test('falls back to the base address format', () => {
    expect(
      computeSnailmailAddressFormat({
        snailmailLayout: true,
        countryCode: 'BE',
        street2: null,
        fallbackFormat: 'BE %(zip)s %(city)s',
      }),
    ).toBe('BE %(zip)s %(city)s');
    expect(
      computeSnailmailAddressFormat({
        snailmailLayout: false,
        countryCode: 'DE',
        street2: 'x',
        fallbackFormat: FALLBACK_FORMAT,
      }),
    ).toBe(FALLBACK_FORMAT);
  });
});

describe('letter address propagation', () => {
  // :12-26.
  test('declares the six address fields in source order', () => {
    expect(SNAILMAIL_LETTER_ADDRESS_FIELDS).toEqual([
      'street',
      'street2',
      'city',
      'zip',
      'state_id',
      'country_id',
    ]);
  });

  test('keeps only the address fields present in the partner write', () => {
    expect(
      extractLetterAddressValues({
        street: 'New Street 99',
        city: 'New City',
        zip: '9999',
        name: 'Ignored',
        country_id: 21,
      }),
    ).toEqual({ street: 'New Street 99', city: 'New City', zip: '9999', country_id: 21 });
  });

  test('keeps explicit nulls and an empty write', () => {
    expect(extractLetterAddressValues({ street: null })).toEqual({ street: null });
    expect(extractLetterAddressValues({ name: 'No address' })).toEqual({});
  });

  test('only pending and error letters follow the partner', () => {
    expect(LETTER_ADDRESS_UPDATE_STATES).toEqual(['pending', 'error']);
  });
});
