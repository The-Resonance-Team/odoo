import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_GEO_PROVIDERS,
  GEO_PROVIDER_PARAM,
  GOOGLE_MAP_API_KEY_PARAM,
  getGeoProvider,
  getGoogleMapApiKey,
  planProviderConfigWrite,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_geolocalize
//   models/base_geocoder.py _get_provider :33-40, get_google_map_api_key :13-14
//   models/res_config_settings.py set_values :23-27
//   data/data.xml :1-12

const providers = [
  { id: 7, techName: 'openstreetmap', name: 'Open Street Map' },
  { id: 9, techName: 'googlemap', name: 'Google Place Map' },
];

describe('getGeoProvider', () => {
  test('the configured id selects its provider', () => {
    // :35-37 browse(int(prov_id))
    expect(getGeoProvider(9, providers)).toEqual(providers[1]);
  });

  test('an unknown id falls back to the first provider', () => {
    // :38-39 exists() is false -> search([], limit=1)
    expect(getGeoProvider(99, providers)).toEqual(providers[0]);
  });

  test('zero (the unset parameter) falls back to the first provider', () => {
    // get_int returns 0 for an unset/empty parameter, and 0 is falsy.
    expect(getGeoProvider(0, providers)).toEqual(providers[0]);
    expect(getGeoProvider(null, providers)).toEqual(providers[0]);
  });

  test('no provider at all yields null', () => {
    // The empty recordset: its tech_name is False.
    expect(getGeoProvider(null, [])).toBeNull();
  });

  test('the data-file defaults are the two Odoo providers, Open Street Map first', () => {
    // data.xml:3-11; search([], limit=1) on the default id order returns the first created.
    expect(DEFAULT_GEO_PROVIDERS).toEqual([
      { techName: 'openstreetmap', name: 'Open Street Map' },
      { techName: 'googlemap', name: 'Google Place Map' },
    ]);
    expect(getGeoProvider(null)).toEqual(DEFAULT_GEO_PROVIDERS[0]);
    expect(getGeoProvider(null)?.techName).toBe('openstreetmap');
  });
});

describe('getGoogleMapApiKey', () => {
  test('a configured key is returned', () => {
    expect(getGoogleMapApiKey('secret')).toBe('secret');
  });

  test('an unset or empty key is null', () => {
    // if not apikey (:149)
    expect(getGoogleMapApiKey('')).toBeNull();
    expect(getGoogleMapApiKey(null)).toBeNull();
    expect(getGoogleMapApiKey(undefined)).toBeNull();
  });
});

describe('planProviderConfigWrite', () => {
  test('a selected provider needs no extra write', () => {
    // The field's config_parameter already writes it.
    expect(planProviderConfigWrite(9)).toBeNull();
  });

  test('no provider clears the parameter so the default displays', () => {
    // res_config_settings.py:25-27 set_int('base_geolocalize.geo_provider', None)
    expect(planProviderConfigWrite(null)).toEqual({ key: GEO_PROVIDER_PARAM, value: null });
    expect(planProviderConfigWrite(0)).toEqual({ key: GEO_PROVIDER_PARAM, value: null });
  });

  test("the parameter keys are Odoo's", () => {
    expect(GEO_PROVIDER_PARAM).toBe('base_geolocalize.geo_provider');
    expect(GOOGLE_MAP_API_KEY_PARAM).toBe('base_geolocalize.google_map_api_key');
  });
});
