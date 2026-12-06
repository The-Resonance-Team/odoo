import { describe, expect, test } from 'bun:test';
import { displayAddress, getAddressFormat, reorderAddressFields } from '@odoo/addon-base';

// Odoo 20 source: odoo/addons/base/models/res_partner.py:1302-1341
// (_get_default_address_format, _get_address_format, _prepare_display_address,
// _display_address) and :187-196 (city-line field reordering). Country
// address formats come from odoo/addons/base/data/res_country_data.xml.

const DEFAULT_FORMAT = '%(street)s\n%(street2)s\n%(city)s %(state_code)s %(zip)s\n%(country_name)s';
const GERMAN_FORMAT = '%(street)s\n%(street2)s\n%(zip)s %(city)s\n%(country_name)s';
const US_FORMAT = '%(street)s\n%(street2)s\n%(city)s %(state_code)s %(zip)s\n%(country_name)s';
const FORM_FIELDS = ['street', 'street2', 'zip', 'city', 'state_id', 'country_id'];

describe('getAddressFormat', () => {
  test('uses the default template without a country format', () => {
    // res_partner.py:1303-1307.
    expect(getAddressFormat(null)).toBe(DEFAULT_FORMAT);
    expect(getAddressFormat(undefined)).toBe(DEFAULT_FORMAT);
    expect(getAddressFormat('')).toBe(DEFAULT_FORMAT);
  });

  test('uses the country format when present', () => {
    expect(getAddressFormat(GERMAN_FORMAT)).toBe(GERMAN_FORMAT);
  });
});

describe('displayAddress', () => {
  test('formats the default template without a country', () => {
    // res_partner.py:1328-1342 with the default :1304.
    expect(
      displayAddress({
        street: '123 Main St',
        street2: 'Apt 4',
        city: 'Springfield',
        stateCode: 'IL',
        zip: '62701',
        countryName: 'United States',
      }),
    ).toBe('123 Main St\nApt 4\nSpringfield IL 62701\nUnited States');
  });

  test('follows the country format, here zip before city', () => {
    // res_country_data.xml address_format, e.g. Germany.
    expect(
      displayAddress({
        street: 'Hauptstrasse 1',
        city: 'Berlin',
        zip: '10115',
        countryName: 'Germany',
        countryAddressFormat: GERMAN_FORMAT,
      }),
    ).toBe('Hauptstrasse 1\n10115 Berlin\nGermany');
  });

  test('state_name and country_code placeholders are filled', () => {
    expect(
      displayAddress({
        street: '1 Main',
        city: 'Austin',
        stateName: 'Texas',
        zip: '78701',
        countryCode: 'US',
        countryName: 'United States',
        countryAddressFormat:
          '%(city)s, %(state_name)s %(zip)s\n%(country_name)s (%(country_code)s)',
      }),
    ).toBe('Austin, Texas 78701\nUnited States (US)');
  });

  test('a parent partner prefixes the commercial company name', () => {
    // res_partner.py:1322-1325.
    expect(
      displayAddress(
        {
          street: '123 Main St',
          city: 'Springfield',
          stateCode: 'IL',
          zip: '62701',
          parentName: 'Azure Interior',
          hasParent: true,
        },
        { separator: ', ' },
      ),
    ).toBe('Azure Interior, 123 Main St, Springfield IL 62701');
  });

  test('withoutName drops the parent prefix', () => {
    expect(
      displayAddress(
        {
          street: '123 Main St',
          city: 'Springfield',
          parentName: 'Azure Interior',
          hasParent: true,
        },
        { withoutName: true },
      ),
    ).toBe('123 Main St\nSpringfield');
  });

  test('collapses repeated spaces and drops empty lines', () => {
    // res_partner.py:1340-1342.
    expect(
      displayAddress({
        street: '  1 Main  ',
        street2: null,
        city: 'New   York',
        countryName: 'US',
      }),
    ).toBe('1 Main\nNew York\nUS');
  });

  test('unknown placeholders render empty like the defaultdict', () => {
    // _prepare_display_address starts from defaultdict(str) (res_partner.py:1311).
    expect(displayAddress({ city: 'Austin', countryAddressFormat: '%(city)s %(unknown)s' })).toBe(
      'Austin',
    );
  });
});

describe('reorderAddressFields', () => {
  test('default format puts the city line before zip and state', () => {
    // res_partner.py:189-196: city line is "city state_code zip".
    expect(reorderAddressFields(FORM_FIELDS, DEFAULT_FORMAT)).toEqual([
      'street',
      'street2',
      'city',
      'state_id',
      'zip',
      'country_id',
    ]);
  });

  test('US format keeps city, state, zip order', () => {
    expect(reorderAddressFields(FORM_FIELDS, US_FORMAT)).toEqual([
      'street',
      'street2',
      'city',
      'state_id',
      'zip',
      'country_id',
    ]);
  });

  test('zip-first country format keeps zip before city', () => {
    expect(reorderAddressFields(FORM_FIELDS, GERMAN_FORMAT)).toEqual([
      'street',
      'street2',
      'zip',
      'city',
      'state_id',
      'country_id',
    ]);
  });

  test('state-first country format moves state before zip and city', () => {
    expect(reorderAddressFields(FORM_FIELDS, '%(state_code)s %(zip)s %(city)s')).toEqual([
      'street',
      'street2',
      'state_id',
      'zip',
      'city',
      'country_id',
    ]);
  });

  test('state_name is treated as state_id', () => {
    expect(reorderAddressFields(FORM_FIELDS, '%(state_name)s %(city)s')).toEqual([
      'street',
      'street2',
      'state_id',
      'city',
      'zip',
      'country_id',
    ]);
  });

  test('a format without a city line leaves the fields unchanged', () => {
    const fields = reorderAddressFields(FORM_FIELDS, '%(street)s\n%(country_name)s');
    expect(fields).toEqual(FORM_FIELDS);
    expect(fields).not.toBe(FORM_FIELDS);
  });

  test('missing form fields are skipped, as addnext does with a missing node', () => {
    expect(reorderAddressFields(['street', 'city'], GERMAN_FORMAT)).toEqual(['street', 'city']);
  });
});
