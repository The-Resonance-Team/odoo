import { describe, expect, test } from 'bun:test';

import {
  FIELDS_MAPPING,
  FIELDS_PRIORITY,
  UNKNOWN_FIELD_PRIORITY,
  addressComponentPriority,
  getStandardFields,
  pickAddressComponentType,
  sortAddressComponents,
} from '../index';

// Odoo 20 source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// FIELDS_MAPPING :23-33, FIELDS_PRIORITY :35-37, type picking :169-175.

describe('FIELDS_MAPPING', () => {
  test('matches the Odoo mapping exactly', () => {
    expect(FIELDS_MAPPING).toEqual({
      country: ['country'],
      street_number: ['number'],
      locality: ['city'],
      postal_town: ['city'],
      route: ['street'],
      sublocality_level_1: ['street2'],
      postal_code: ['zip'],
      administrative_area_level_1: ['state', 'city'],
      administrative_area_level_2: ['state', 'city'],
    });
  });

  test('unknown types have no standard fields', () => {
    expect(getStandardFields('political')).toEqual([]);
  });
});

describe('FIELDS_PRIORITY', () => {
  test('keeps Odoo order', () => {
    expect(FIELDS_PRIORITY).toEqual([
      'country',
      'street_number',
      'locality',
      'postal_town',
      'route',
      'postal_code',
      'administrative_area_level_1',
      'administrative_area_level_2',
    ]);
  });

  test('known types use their index, unknown types use 100', () => {
    expect(addressComponentPriority('country')).toBe(0);
    expect(addressComponentPriority('administrative_area_level_2')).toBe(7);
    expect(addressComponentPriority('political')).toBe(UNKNOWN_FIELD_PRIORITY);
  });
});

describe('pickAddressComponentType', () => {
  test('keeps the first known type, not the first type', () => {
    // From tests/mock_google_places.py: "should work w/ unordered types".
    expect(pickAddressComponentType(['political', 'country'])).toBe('country');
    expect(pickAddressComponentType(['locality', 'political'])).toBe('locality');
  });

  test('falls back to the first type when none is known', () => {
    expect(pickAddressComponentType(['neighborhood', 'geocode'])).toBe('neighborhood');
  });

  test('an empty type list raises like Odoo types[0]', () => {
    expect(() => pickAddressComponentType([])).toThrow(RangeError);
  });
});

describe('sortAddressComponents', () => {
  test('orders by priority and keeps equal priorities stable', () => {
    const sorted = sortAddressComponents([
      { type: 'administrative_area_level_2', name: 'City of Sydney' },
      { type: 'postal_code', name: '2009' },
      { type: 'political', name: 'unknown' },
      { type: 'country', name: 'Australia' },
      { type: 'administrative_area_level_1', name: 'New South Wales' },
      { type: 'street_number', name: '48' },
      { type: 'political', name: 'unknown later' },
    ]);
    expect(sorted.map((component) => component.name)).toEqual([
      'Australia',
      '48',
      '2009',
      'New South Wales',
      'City of Sydney',
      'unknown',
      'unknown later',
    ]);
  });

  test('does not mutate the input', () => {
    const input = [{ type: 'route' }, { type: 'country' }];
    sortAddressComponents(input);
    expect(input).toEqual([{ type: 'route' }, { type: 'country' }]);
  });
});
