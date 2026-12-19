import { describe, expect, test } from 'bun:test';

import {
  type GeoFindOptions,
  GeoLocalizationError,
  type GeoProviderCalls,
  geoFind,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_geolocalize/models/base_geocoder.py
//   geo_find :61-81

function calls(
  openstreetmap: (addr: string, options: GeoFindOptions) => [number, number] | null,
): GeoProviderCalls {
  return { openstreetmap };
}

describe('geoFind', () => {
  test('dispatches to the provider call named by its technical name', () => {
    // :68-71 getattr(self, '_call_' + provider)
    expect(
      geoFind(
        'Paris',
        'openstreetmap',
        calls(() => [48.8, 2.3]),
      ),
    ).toEqual([48.8, 2.3]);
  });

  test('forwards the keyword options', () => {
    // :62, :71 geo_find(search, force_country=country)
    let received: GeoFindOptions | undefined;
    geoFind(
      'Paris',
      'openstreetmap',
      calls((_addr, options) => {
        received = options;
        return null;
      }),
      { forceCountry: 'France' },
    );
    expect(received).toEqual({ forceCountry: 'France' });
  });

  test('an unimplemented provider raises the Odoo error', () => {
    // :72-75
    expect(() => geoFind('Paris', 'nope', {})).toThrow(GeoLocalizationError);
    try {
      geoFind('Paris', 'nope', {});
    } catch (error) {
      expect(error).toBeInstanceOf(GeoLocalizationError);
      expect((error as GeoLocalizationError).code).toBe('provider-not-implemented');
      expect((error as GeoLocalizationError).message).toBe(
        'Provider nope is not implemented for geolocation service.',
      );
    }
  });

  test('no provider renders as Python False', () => {
    // :74 %s of an empty recordset
    expect(() => geoFind('Paris', null, {})).toThrow(
      'Provider False is not implemented for geolocation service.',
    );
  });

  test('inherited object properties are not provider calls', () => {
    // hasattr would look up _call_toString, which does not exist in Odoo.
    expect(() => geoFind('Paris', 'toString', {})).toThrow(GeoLocalizationError);
  });

  test('a GeoLocalizationError from the call is re-raised', () => {
    // :76-77 except UserError: raise
    const error = new GeoLocalizationError('google-status', 'nope');
    expect(() =>
      geoFind(
        'Paris',
        'openstreetmap',
        calls(() => {
          throw error;
        }),
      ),
    ).toThrow(error);
  });

  test('any other failure is no result', () => {
    // :78-80 except Exception -> result = None
    expect(() =>
      geoFind(
        'Paris',
        'openstreetmap',
        calls(() => {
          throw new TypeError('boom');
        }),
      ),
    ).not.toThrow();
    expect(
      geoFind(
        'Paris',
        'openstreetmap',
        calls(() => {
          throw new TypeError('boom');
        }),
      ),
    ).toBeNull();
  });
});
