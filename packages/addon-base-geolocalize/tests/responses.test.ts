import { describe, expect, test } from 'bun:test';

import {
  type GoogleMapSearchOutcome,
  googleMapStatusError,
  parseGoogleMapReverseResponse,
  parseGoogleMapSearchResponse,
  parseOpenStreetMapReverseResponse,
  parseOpenStreetMapSearchResponse,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_geolocalize/models/base_geocoder.py
//   _call_openstreetmap :104-105, _call_openstreetmap_reverse :138-141,
//   _call_googlemap :164-180, _call_googlemap_reverse :200-208

function coordinateOf(outcome: GoogleMapSearchOutcome) {
  return outcome.kind === 'coordinates' ? outcome.coordinate : null;
}

describe('parseOpenStreetMapSearchResponse', () => {
  test('reads the first result lat/lon as floats', () => {
    // :104-105 geo = result[0]; float(geo['lat']), float(geo['lon'])
    expect(parseOpenStreetMapSearchResponse([{ lat: '48.8584', lon: '2.2945' }])).toEqual([
      48.8584, 2.2945,
    ]);
    expect(parseOpenStreetMapSearchResponse([{ lat: 48, lon: 2 }])).toEqual([48, 2]);
  });

  test('an empty or malformed answer is no result', () => {
    // The IndexError/KeyError/ValueError reaches geo_find's generic handler (:78-80).
    expect(parseOpenStreetMapSearchResponse([])).toBeNull();
    expect(parseOpenStreetMapSearchResponse({})).toBeNull();
    expect(parseOpenStreetMapSearchResponse(null)).toBeNull();
    expect(parseOpenStreetMapSearchResponse([{ lat: 'x', lon: '2' }])).toBeNull();
    expect(parseOpenStreetMapSearchResponse([{ lon: '2' }])).toBeNull();
    expect(parseOpenStreetMapSearchResponse([{ lat: '', lon: '2' }])).toBeNull();
  });
});

describe('parseGoogleMapSearchResponse', () => {
  const ok = {
    status: 'OK',
    results: [{ geometry: { location: { lat: 48.8584, lng: 2.2945 } } }],
  };

  test('OK reads the first geometry location', () => {
    // :176-177
    expect(coordinateOf(parseGoogleMapSearchResponse(ok))).toEqual([48.8584, 2.2945]);
  });

  test('ZERO_RESULTS is not found', () => {
    // :165-166
    expect(parseGoogleMapSearchResponse({ status: 'ZERO_RESULTS' }).kind).toBe('not-found');
  });

  test("another status is a provider error with Odoo's message", () => {
    // :167-175
    const outcome = parseGoogleMapSearchResponse({
      status: 'REQUEST_DENIED',
      error_message: 'The provided API key is invalid.',
    });
    expect(outcome).toEqual({
      kind: 'provider-error',
      status: 'REQUEST_DENIED',
      message:
        'Unable to geolocate, received the error:\nThe provided API key is invalid.\n\nGoogle made this a paid feature.\nYou should first enable billing on your Google account.\nThen, go to Developer Console, and enable the APIs:\nGeocoding, Maps Static, Maps Javascript.\n',
    });
  });

  test('a missing error message renders as Python None', () => {
    // result.get('error_message') has no default in the message (:174).
    expect(googleMapStatusError(undefined)).toContain('received the error:\nNone\n');
    expect(googleMapStatusError('')).toContain('received the error:\n\n\n');
  });

  test('a malformed OK answer is unexpected', () => {
    // KeyError/ValueError are caught (:178-180), an IndexError falls to geo_find.
    expect(parseGoogleMapSearchResponse({ status: 'OK', results: [] }).kind).toBe('unexpected');
    expect(parseGoogleMapSearchResponse({ status: 'OK', results: [{ geometry: {} }] }).kind).toBe(
      'unexpected',
    );
    expect(
      parseGoogleMapSearchResponse({
        status: 'OK',
        results: [{ geometry: { location: { lat: 'x', lng: 2 } } }],
      }).kind,
    ).toBe('unexpected');
  });

  test('a missing status is unexpected', () => {
    // result['status'] raises KeyError, caught at :178.
    expect(parseGoogleMapSearchResponse({}).kind).toBe('unexpected');
    expect(parseGoogleMapSearchResponse(null).kind).toBe('unexpected');
  });
});

describe('parseGoogleMapReverseResponse', () => {
  test('OK returns the first result address components', () => {
    // :200-205
    expect(
      parseGoogleMapReverseResponse({
        status: 'OK',
        results: [
          {
            address_components: [
              { long_name: 'Paris', short_name: 'Paris', types: ['locality'] },
              { long_name: 'France', short_name: 'FR', types: ['country'] },
            ],
          },
        ],
      }),
    ).toEqual([
      { types: ['locality'], long_name: 'Paris', short_name: 'Paris' },
      { types: ['country'], long_name: 'France', short_name: 'FR' },
    ]);
  });

  test('a non-OK or malformed answer is null', () => {
    // :201-208
    expect(parseGoogleMapReverseResponse({ status: 'ZERO_RESULTS' })).toBeNull();
    expect(parseGoogleMapReverseResponse({})).toBeNull();
    expect(parseGoogleMapReverseResponse({ status: 'OK', results: [] })).toBeNull();
    expect(parseGoogleMapReverseResponse({ status: 'OK', results: [{}] })).toBeNull();
    expect(parseGoogleMapReverseResponse(null)).toBeNull();
  });
});

describe('parseOpenStreetMapReverseResponse', () => {
  test('returns the address of the Nominatim answer', () => {
    // _get_localisation :253-256 reads result.get("address").
    expect(
      parseOpenStreetMapReverseResponse({
        address: { country_code: 'fr', city: 'Paris', postcode: '75001' },
      }),
    ).toEqual({ country_code: 'fr', city: 'Paris', postcode: '75001' });
  });

  test('keeps the fields the localisation reads', () => {
    expect(
      parseOpenStreetMapReverseResponse({
        address: {
          country_code: 'fr',
          city_district: '9e',
          town: 'T',
          village: 'V',
          city: 'Paris',
          postcode: '75009',
          road: 'Rue X',
        },
      }),
    ).toEqual({
      country_code: 'fr',
      city_district: '9e',
      town: 'T',
      village: 'V',
      city: 'Paris',
      postcode: '75009',
    });
  });

  test('a missing address is null', () => {
    expect(parseOpenStreetMapReverseResponse({})).toBeNull();
    expect(parseOpenStreetMapReverseResponse({ address: null })).toBeNull();
    expect(parseOpenStreetMapReverseResponse(null)).toBeNull();
  });
});
