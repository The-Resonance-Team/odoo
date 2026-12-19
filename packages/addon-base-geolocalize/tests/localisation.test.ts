import { describe, expect, test } from 'bun:test';

import {
  type LocalisationInput,
  formatLocalisation,
  getLocalisation,
  resolveLocalisationValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_geolocalize/models/base_geocoder.py
//   _get_localisation :232-266

const countryNames: Record<string, string> = { FR: 'France', BE: 'Belgium' };
const countryNameByCode = (code: string) => countryNames[code];

function input(overrides: Partial<LocalisationInput> = {}): LocalisationInput {
  return { geoip: {}, countryNameByCode, ...overrides };
}

describe('resolveLocalisationValues', () => {
  test('the geoip values are the starting point', () => {
    // :233-235
    expect(
      resolveLocalisationValues(input({ geoip: { city: 'Paris', countryCode: 'FR' } })),
    ).toEqual({
      city: 'Paris',
      countryCode: 'FR',
      postcode: null,
    });
  });

  test('Google components override city, country and postcode', () => {
    // :238-246 locality/sublocality -> long_name, country -> short_name, postal_code -> long_name
    expect(
      resolveLocalisationValues(
        input({
          geoip: { city: 'Old', countryCode: 'BE' },
          googleComponents: [
            { types: ['locality'], long_name: 'Lyon' },
            { types: ['country'], short_name: 'FR' },
            { types: ['postal_code'], long_name: '69001' },
          ],
        }),
      ),
    ).toEqual({ city: 'Lyon', countryCode: 'FR', postcode: '69001' });
  });

  test('a sublocality also names the city', () => {
    expect(
      resolveLocalisationValues(
        input({ googleComponents: [{ types: ['sublocality'], long_name: '9e' }] }),
      ).city,
    ).toBe('9e');
  });

  test('the OpenStreetMap address fills in when the city or country is missing', () => {
    // :249-256
    expect(
      resolveLocalisationValues(
        input({
          geoip: { city: 'Lyon' },
          osmAddress: { country_code: 'fr', city: 'Paris', postcode: '75001' },
        }),
      ),
    ).toEqual({ city: 'Paris', countryCode: 'fr', postcode: '75001' });
  });

  test('the OpenStreetMap address is not read when both are known', () => {
    expect(
      resolveLocalisationValues(
        input({
          geoip: { city: 'Paris', countryCode: 'FR' },
          osmAddress: { country_code: 'be', city: 'Brussels' },
        }),
      ),
    ).toEqual({ city: 'Paris', countryCode: 'FR', postcode: null });
  });

  test('city_district wins over town, village and city', () => {
    // :255 address.get("city_district") or ... or address.get("city")
    const address = { city_district: 'D', town: 'T', village: 'V', city: 'C' };
    expect(resolveLocalisationValues(input({ osmAddress: address })).city).toBe('D');
    expect(
      resolveLocalisationValues(input({ osmAddress: { town: 'T', village: 'V', city: 'C' } })).city,
    ).toBe('T');
    expect(resolveLocalisationValues(input({ osmAddress: { village: 'V', city: 'C' } })).city).toBe(
      'V',
    );
    expect(resolveLocalisationValues(input({ osmAddress: { city: 'C' } })).city).toBe('C');
  });
});

describe('formatLocalisation', () => {
  test('postcode, city and country are separated as Odoo does', () => {
    // :260-264
    expect(
      formatLocalisation({ city: 'Paris', countryCode: 'FR', postcode: '75001' }, 'France'),
    ).toBe('75001 Paris, France');
    expect(formatLocalisation({ city: 'Paris', countryCode: 'FR', postcode: null }, 'France')).toBe(
      'Paris, France',
    );
    expect(formatLocalisation({ city: null, countryCode: 'FR', postcode: '75001' }, 'France')).toBe(
      '75001, France',
    );
    expect(formatLocalisation({ city: 'Paris', countryCode: null, postcode: null }, null)).toBe(
      'Paris',
    );
    expect(formatLocalisation({ city: null, countryCode: null, postcode: '75001' }, null)).toBe(
      '75001',
    );
  });

  test('nothing known is Unknown', () => {
    // :266 return res or _("Unknown")
    expect(formatLocalisation({ city: null, countryCode: null, postcode: null }, null)).toBe(
      'Unknown',
    );
  });
});

describe('getLocalisation', () => {
  test('merges, looks the country up by upper-cased code and formats', () => {
    // :258 country_code.upper()
    expect(
      getLocalisation(
        input({ geoip: { city: 'Paris', countryCode: 'fr' }, osmAddress: { country_code: 'fr' } }),
      ),
    ).toBe('Paris, France');
  });

  test('a postcode from OpenStreetMap comes first', () => {
    expect(
      getLocalisation(
        input({ osmAddress: { country_code: 'fr', city: 'Paris', postcode: '75001' } }),
      ),
    ).toBe('75001 Paris, France');
  });

  test('an unknown country code keeps the city only', () => {
    expect(getLocalisation(input({ geoip: { city: 'Nowhere', countryCode: 'ZZ' } }))).toBe(
      'Nowhere',
    );
  });

  test('no data at all is Unknown', () => {
    expect(getLocalisation(input())).toBe('Unknown');
  });
});
