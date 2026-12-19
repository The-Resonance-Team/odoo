import { describe, expect, test } from 'bun:test';

import {
  PlacesRequestError,
  buildPlaceDetailsParams,
  chooseFormattedStreetNumber,
  firstAddressSegment,
  formatStreetNumber,
  normalizeAddressComponents,
  normalizePlaceDetails,
  performPlaceDetails,
  type AddressResolvers,
  type GooglePlaceDetailsResponse,
  type PlaceDetailsParams,
} from '../index';

// Odoo 20 source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// _perform_complete_place_search :142-191. Responses: tests/mock_google_places.py.
// Expected values: tests/test_ui.py test_google_api_calls and test_google_api_calls2.

const MOCK_API_KEY = 'Tm9ib2R5IGV4cGVjdHMgdGhlIFNwYW5pc2ggaW5xdWlzaXRpb24gIQ==';

// odoo.tools.html2plaintext is caller-supplied; this helper is enough for the
// span-only markup of the mock.
function htmlToPlaintext(html: string): string {
  return html.replace(/<[^>]*>/g, '');
}

function stubResolvers(
  options: {
    country?: readonly [bigint, string] | null;
    states?: readonly (readonly [bigint, string])[];
    city?: { id: bigint; name: string; state?: readonly [bigint, string] | null } | null;
  } = {},
): AddressResolvers {
  return {
    findCountryByCode: () => options.country ?? null,
    findCountryStates: () => options.states ?? [],
    findCityByName: () => options.city ?? null,
  };
}

const AUSTRALIA_RESPONSE: GooglePlaceDetailsResponse = {
  result: {
    address_components: [
      { long_name: '48', short_name: '48', types: ['street_number'] },
      { long_name: 'Pirrama Road', short_name: 'Pirrama Rd', types: ['route'] },
      { long_name: 'Pyrmont', short_name: 'Pyrmont', types: ['locality', 'political'] },
      {
        long_name: 'City of Sydney',
        short_name: 'City of Sydney',
        types: ['administrative_area_level_2', 'political'],
      },
      {
        long_name: 'New South Wales',
        short_name: 'NSW',
        types: ['administrative_area_level_1', 'political'],
      },
      { long_name: 'Australia', short_name: 'AU', types: ['political', 'country'] },
      { long_name: '2009', short_name: '2009', types: ['postal_code'] },
    ],
    adr_address:
      '<span class="street-address">48 Pirrama Rd</span>, <span class="locality">Pyrmont</span> <span class="region">NSW</span> <span class="postal-code">2009</span>, <span class="country-name">Australia</span>',
  },
  status: 'OK',
} as GooglePlaceDetailsResponse;

const RAMILLIES_RESPONSE: GooglePlaceDetailsResponse = {
  result: {
    address_components: [
      { long_name: '9', short_name: '9', types: ['street_number'] },
      { long_name: 'rue de Bourlottes', types: ['route'] },
      {
        long_name: 'Grand-Rosière-Hotômont',
        types: ['sublocality_level_1'],
      },
      { long_name: 'Ramillies', types: ['locality'] },
    ],
    adr_address: '',
  },
  status: 'OK',
} as GooglePlaceDetailsResponse;

describe('buildPlaceDetailsParams', () => {
  test('matches the parameters asserted by test_google_api_calls', () => {
    expect(
      buildPlaceDetailsParams({
        apiKey: MOCK_API_KEY,
        googlePlaceId: 'custom_place_id',
        sessionId: 'some_client_session_token',
      }),
    ).toEqual({
      key: MOCK_API_KEY,
      place_id: 'custom_place_id',
      fields: 'address_component,adr_address',
      sessiontoken: 'some_client_session_token',
    });
  });

  test('adds the language only when given', () => {
    expect(buildPlaceDetailsParams({ languageCode: 'fr' }).language).toBe('fr');
    expect(buildPlaceDetailsParams().language).toBeUndefined();
  });
});

describe('normalizeAddressComponents', () => {
  test('keeps the first known type and defaults a missing short_name', () => {
    expect(
      normalizeAddressComponents([
        { long_name: 'Australia', short_name: 'AU', types: ['political', 'country'] },
        { long_name: 'rue de Bourlottes', types: ['route'] },
      ]),
    ).toEqual([
      { long_name: 'Australia', short_name: 'AU', type: 'country' },
      { long_name: 'rue de Bourlottes', short_name: '', type: 'route' },
    ]);
  });
});

describe('street number formatting', () => {
  test('firstAddressSegment keeps what precedes the first comma', () => {
    expect(firstAddressSegment('<span>48 Pirrama Rd</span>, Pyrmont')).toBe(
      '<span>48 Pirrama Rd</span>',
    );
    expect(firstAddressSegment('')).toBe('');
  });

  test('formatStreetNumber joins and trims', () => {
    expect(formatStreetNumber('48', 'Pirrama Road')).toBe('48 Pirrama Road');
    expect(formatStreetNumber('9')).toBe('9');
    expect(formatStreetNumber('9', '')).toBe('9');
  });

  test('chooseFormattedStreetNumber prefers HTML when it is not shorter', () => {
    // "52 High Road Street" abbreviated by Google as "52 HR St".
    expect(chooseFormattedStreetNumber('52 HR St', '52 High Road Street')).toBe(
      '52 High Road Street',
    );
    expect(chooseFormattedStreetNumber('48 Pirrama Road', '48 Pirrama Road')).toBe(
      '48 Pirrama Road',
    );
    expect(chooseFormattedStreetNumber('48 Pirrama Road Extra', '48 Pirrama Road')).toBe(
      '48 Pirrama Road Extra',
    );
  });
});

describe('normalizePlaceDetails', () => {
  test('maps the Australia mock to the values asserted by test_google_api_calls', () => {
    expect(
      normalizePlaceDetails({
        response: AUSTRALIA_RESPONSE,
        sourceAddress: 'Ramillies',
        resolve: stubResolvers({
          country: [14n, 'Australia'],
          states: [[3n, 'New South Wales']],
        }),
        htmlToPlaintext,
      }),
    ).toEqual({
      country: [14n, 'Australia'],
      number: '48',
      city: 'Pyrmont',
      street: 'Pirrama Road',
      zip: '2009',
      state: [3n, 'New South Wales'],
      formatted_street_number: '48 Pirrama Road',
    });
  });

  test('maps the incomplete mock to the values asserted by test_google_api_calls2', () => {
    expect(
      normalizePlaceDetails({
        response: RAMILLIES_RESPONSE,
        sourceAddress: 'Ramillies',
        resolve: stubResolvers(),
        htmlToPlaintext,
      }),
    ).toEqual({
      city: 'Ramillies',
      formatted_street_number: '9 rue de Bourlottes',
      number: '9',
      street: 'rue de Bourlottes',
      street2: 'Grand-Rosière-Hotômont',
    });
  });

  test('guesses the number when Google omits street_number', () => {
    const result = normalizePlaceDetails({
      response: {
        result: {
          address_components: [{ long_name: 'Ramillies', types: ['locality'] }],
          adr_address: '',
        },
      },
      sourceAddress: 'Odoo Farm 3, 1367 Ramillies',
      resolve: stubResolvers(),
      htmlToPlaintext,
    });
    expect(result?.number).toBe('Odoo Farm 3');
    expect(result?.formatted_street_number).toBe('Odoo Farm 3');
  });

  test('missing result, adr_address or address_components give null', () => {
    const base = { sourceAddress: 'x', resolve: stubResolvers(), htmlToPlaintext };
    expect(normalizePlaceDetails({ ...base, response: {} })).toBeNull();
    expect(
      normalizePlaceDetails({
        ...base,
        response: { result: { address_components: [] } as never },
      }),
    ).toBeNull();
    expect(
      normalizePlaceDetails({
        ...base,
        response: { result: { adr_address: 'x' } as never },
      }),
    ).toBeNull();
  });
});

describe('performPlaceDetails', () => {
  test('calls the details route and normalizes the response', async () => {
    let seenRoute: string | undefined;
    let seenParams: PlaceDetailsParams | undefined;
    const result = await performPlaceDetails(
      {
        sourceAddress: 'Ramillies',
        googlePlaceId: 'custom_place_id',
        apiKey: 'k',
        sessionId: 's',
        resolve: stubResolvers(),
        htmlToPlaintext,
      },
      {
        callGoogleRoute: async (route, params) => {
          seenRoute = route;
          seenParams = params;
          return RAMILLIES_RESPONSE;
        },
      },
    );
    expect(seenRoute).toBe('/details/json');
    expect(seenParams).toEqual({
      key: 'k',
      place_id: 'custom_place_id',
      fields: 'address_component,adr_address',
      sessiontoken: 's',
    });
    expect(result?.city).toBe('Ramillies');
  });

  test('a caught error returns null and is logged', async () => {
    const logged: unknown[] = [];
    const result = await performPlaceDetails(
      {
        sourceAddress: 'x',
        resolve: stubResolvers(),
        htmlToPlaintext,
      },
      {
        callGoogleRoute: async () => {
          throw new PlacesRequestError('timeout', 'boom');
        },
        logError: (error) => logged.push(error),
      },
    );
    expect(result).toBeNull();
    expect(logged).toHaveLength(1);
  });

  test('any other error propagates', async () => {
    await expect(
      performPlaceDetails(
        { sourceAddress: 'x', resolve: stubResolvers(), htmlToPlaintext },
        {
          callGoogleRoute: async () => {
            throw new Error('network down');
          },
        },
      ),
    ).rejects.toThrow('network down');
  });
});
