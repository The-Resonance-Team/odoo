import { describe, expect, test } from 'bun:test';

import {
  GEO_QUERY_ADDRESS_FORMATTERS,
  geoQueryAddress,
  geoQueryAddressDefault,
  geoQueryAddressGoogleMap,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_geolocalize/models/base_geocoder.py
//   geo_query_address :42-59, _geo_query_address_default :210-218,
//   _geo_query_address_googlemap :220-227

describe('geoQueryAddressDefault', () => {
  test('joins every non-empty field with a comma and space', () => {
    // :212-218 address_list = [street, "%s %s" % (zip, city), state, country]
    expect(
      geoQueryAddressDefault({
        street: '1 Main St',
        zip: '12345',
        city: 'Springfield',
        state: 'IL',
        country: 'USA',
      }),
    ).toBe('1 Main St, 12345 Springfield, IL, USA');
  });

  test('the zip and city pair is trimmed', () => {
    // ("%s %s" % (zip or '', city or '')).strip()
    expect(geoQueryAddressDefault({ city: 'Springfield' })).toBe('Springfield');
    expect(geoQueryAddressDefault({ zip: '12345' })).toBe('12345');
    expect(geoQueryAddressDefault({ zip: '12345', city: 'Springfield' })).toBe('12345 Springfield');
  });

  test('empty values are filtered out', () => {
    expect(geoQueryAddressDefault({})).toBe('');
    expect(geoQueryAddressDefault({ street: '', city: '', country: '' })).toBe('');
    expect(geoQueryAddressDefault({ street: '1 Main St', country: 'USA' })).toBe('1 Main St, USA');
  });

  test('a whitespace-only street is kept, as Python truthiness keeps it', () => {
    // filter(None, ...) only drops '', None and other falsy values.
    expect(geoQueryAddressDefault({ street: ' ', country: 'USA' })).toBe(' , USA');
  });
});

describe('geoQueryAddressGoogleMap', () => {
  test('moves the country qualifier in front', () => {
    // :222-226 'Congo, Democratic Republic of the' => 'Democratic Republic of the Congo'
    const result = geoQueryAddressGoogleMap({
      city: 'Kinshasa',
      country: 'Congo, Democratic Republic of the',
    });
    // The second split part keeps its leading space, exactly as Odoo's format does.
    expect(result).toBe('Kinshasa,  Democratic Republic of the Congo');
  });

  test('handles the " of" suffix too', () => {
    expect(geoQueryAddressGoogleMap({ country: 'Congo, Democratic Republic of' })).toBe(
      ' Democratic Republic of Congo',
    );
  });

  test('splits at the first comma only', () => {
    // Python's split(',', 1) keeps the rest of the string in the second part.
    expect(geoQueryAddressGoogleMap({ country: 'A, B, C of' })).toBe(' B, C of A');
  });

  test('leaves other countries unchanged', () => {
    expect(geoQueryAddressGoogleMap({ city: 'Paris', country: 'France' })).toBe('Paris, France');
    expect(geoQueryAddressGoogleMap({ country: 'Republic of the' })).toBe('Republic of the');
    expect(geoQueryAddressGoogleMap({ country: 'Congo' })).toBe('Congo');
  });
});

describe('geoQueryAddress', () => {
  test('googlemap dispatches to the Google formatter', () => {
    expect(geoQueryAddress({ country: 'Congo, Democratic Republic of the' }, 'googlemap')).toBe(
      ' Democratic Republic of the Congo',
    );
  });

  test('an unknown provider falls back to the default join', () => {
    expect(geoQueryAddress({ city: 'Paris', country: 'France' }, 'nope')).toBe('Paris, France');
  });

  test('a missing provider falls back to the default join', () => {
    // _get_provider() can return an empty recordset: tech_name is False (:53-59).
    expect(geoQueryAddress({ city: 'Paris', country: 'France' }, null)).toBe('Paris, France');
    expect(geoQueryAddress({ city: 'Paris', country: 'France' })).toBe('Paris, France');
  });

  test('inherited object properties are not providers', () => {
    // hasattr(self, '_geo_query_address_toString') is false in Odoo.
    expect(geoQueryAddress({ city: 'Paris' }, 'toString')).toBe('Paris');
  });

  test('the formatter table is extensible by the caller', () => {
    const formatters = {
      ...GEO_QUERY_ADDRESS_FORMATTERS,
      custom: ({ city }: { city?: string | null }) => `CUSTOM:${city ?? ''}`,
    };
    expect(geoQueryAddress({ city: 'Paris' }, 'custom', formatters)).toBe('CUSTOM:Paris');
  });
});
