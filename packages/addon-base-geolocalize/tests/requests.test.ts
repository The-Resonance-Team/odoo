import { describe, expect, test } from 'bun:test';

import {
  GEOLOCATION_USER_AGENT,
  GOOGLE_MAPS_GEOCODE_URL,
  GeoLocalizationError,
  NOMINATIM_REVERSE_URL,
  NOMINATIM_SEARCH_URL,
  buildGoogleMapReverseRequest,
  buildGoogleMapSearchRequest,
  buildOpenStreetMapReverseRequest,
  buildOpenStreetMapSearchRequest,
  checkOpenStreetMapReverseAllowed,
  formatCoordinate,
  openStreetMapDelaySeconds,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_geolocalize/models/base_geocoder.py
//   _call_openstreetmap :83-105, _call_openstreetmap_reverse :107-141,
//   _call_googlemap :143-180, _call_googlemap_reverse :182-208

describe('formatCoordinate', () => {
  test('fractional values keep their shortest representation', () => {
    expect(formatCoordinate(48.8584)).toBe('48.8584');
    expect(formatCoordinate(-1.5)).toBe('-1.5');
  });

  test('integer values keep the .0 Python prints for a float', () => {
    expect(formatCoordinate(48)).toBe('48.0');
    expect(formatCoordinate(0)).toBe('0.0');
    expect(formatCoordinate(-0)).toBe('-0.0');
  });

  test('non-finite values use Python spellings', () => {
    expect(formatCoordinate(Number.NaN)).toBe('nan');
    expect(formatCoordinate(Infinity)).toBe('inf');
    expect(formatCoordinate(-Infinity)).toBe('-inf');
  });
});

describe('openStreetMapDelaySeconds', () => {
  test('a cron context waits 15 seconds, anything else 1', () => {
    // :92 and :121 time.sleep(15 if cron_id else 1)
    expect(openStreetMapDelaySeconds(1)).toBe(15);
    expect(openStreetMapDelaySeconds('cron')).toBe(15);
    expect(openStreetMapDelaySeconds(undefined)).toBe(1);
    expect(openStreetMapDelaySeconds(0)).toBe(1);
  });
});

describe('buildOpenStreetMapSearchRequest', () => {
  test('an empty address is not queried', () => {
    // :89-91
    expect(buildOpenStreetMapSearchRequest('')).toBeNull();
    expect(buildOpenStreetMapSearchRequest(null)).toBeNull();
  });

  test('the request is a Nominatim search with the Odoo user agent', () => {
    // :94-97
    expect(buildOpenStreetMapSearchRequest('1 Main St')).toEqual({
      method: 'GET',
      url: NOMINATIM_SEARCH_URL,
      headers: { 'User-Agent': GEOLOCATION_USER_AGENT },
      params: { format: 'json', q: '1 Main St' },
    });
    expect(NOMINATIM_SEARCH_URL).toBe('https://nominatim.openstreetmap.org/search');
    expect(GEOLOCATION_USER_AGENT).toBe('Odoo (http://www.odoo.com/contactus)');
  });
});

describe('buildOpenStreetMapReverseRequest', () => {
  test('a missing or zero coordinate is not queried', () => {
    // :116-118 if not (lat and lon)
    expect(buildOpenStreetMapReverseRequest(null, 2)).toBeNull();
    expect(buildOpenStreetMapReverseRequest(48, null)).toBeNull();
    expect(buildOpenStreetMapReverseRequest(0, 2)).toBeNull();
    expect(buildOpenStreetMapReverseRequest(48, 0)).toBeNull();
  });

  test('the request has format, lat, lon and a 10 second timeout', () => {
    // :124-130
    expect(buildOpenStreetMapReverseRequest(48.8584, 2.2945)).toEqual({
      method: 'GET',
      url: NOMINATIM_REVERSE_URL,
      headers: { 'User-Agent': GEOLOCATION_USER_AGENT },
      params: { format: 'json', lat: '48.8584', lon: '2.2945' },
      timeoutSeconds: 10,
    });
    expect(NOMINATIM_REVERSE_URL).toBe('https://nominatim.openstreetmap.org/reverse');
  });
});

describe('checkOpenStreetMapReverseAllowed', () => {
  test('the reverse call is refused in a test environment', () => {
    // :119-120
    expect(() => checkOpenStreetMapReverseAllowed(true, false)).toThrow(GeoLocalizationError);
    expect(() => checkOpenStreetMapReverseAllowed(false, true)).toThrow(
      'OpenStreetMap calls disabled in testing environment.',
    );
  });

  test('it is allowed outside tests', () => {
    expect(() => checkOpenStreetMapReverseAllowed(false, false)).not.toThrow();
  });
});

describe('buildGoogleMapSearchRequest', () => {
  test('the API key is required', () => {
    // :148-153, mirroring test_googlemap_without_api_key
    expect(() => buildGoogleMapSearchRequest('1 Main St', null)).toThrow(GeoLocalizationError);
    expect(() => buildGoogleMapSearchRequest('1 Main St', '')).toThrow(
      'API key for GeoCoding (Places) required.\nVisit https://developers.google.com/maps/documentation/geocoding/get-api-key for more information.',
    );
  });

  test('the request carries sensor, address and key', () => {
    // :154-155
    expect(buildGoogleMapSearchRequest('1 Main St', 'secret')).toEqual({
      method: 'GET',
      url: GOOGLE_MAPS_GEOCODE_URL,
      headers: {},
      params: { sensor: 'false', address: '1 Main St', key: 'secret' },
    });
    expect(GOOGLE_MAPS_GEOCODE_URL).toBe('https://maps.googleapis.com/maps/api/geocode/json');
  });

  test('a forced country becomes a country component', () => {
    // :156-157 params['components'] = 'country:%s' % force_country
    expect(
      buildGoogleMapSearchRequest('Paris', 'secret', { forceCountry: 'France' }).params,
    ).toEqual({
      sensor: 'false',
      address: 'Paris',
      key: 'secret',
      components: 'country:France',
    });
    expect(buildGoogleMapSearchRequest('Paris', 'secret', { forceCountry: '' }).params).toEqual({
      sensor: 'false',
      address: 'Paris',
      key: 'secret',
    });
  });
});

describe('buildGoogleMapReverseRequest', () => {
  test('without an API key nothing is queried', () => {
    // :187-189
    expect(buildGoogleMapReverseRequest(48.8584, 2.2945, null)).toBeNull();
    expect(buildGoogleMapReverseRequest(48.8584, 2.2945, '')).toBeNull();
  });

  test('the request carries latlng and key with a 10 second timeout', () => {
    // :191-195
    expect(buildGoogleMapReverseRequest(48.8584, 2.2945, 'secret')).toEqual({
      method: 'GET',
      url: GOOGLE_MAPS_GEOCODE_URL,
      headers: {},
      params: { latlng: '48.8584,2.2945', key: 'secret' },
      timeoutSeconds: 10,
    });
    expect(buildGoogleMapReverseRequest(48, 2, 'secret')?.params.latlng).toBe('48.0,2.0');
  });
});
