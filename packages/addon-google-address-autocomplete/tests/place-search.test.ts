import { describe, expect, test } from 'bun:test';

import {
  PlacesRequestError,
  buildPlaceSearchParams,
  normalizePlaceSearchResponse,
  performPlaceSearch,
  shouldSearchPartialAddress,
  type GooglePlaceSearchResponse,
  type PlaceSearchParams,
} from '../index';

// Odoo 20 source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// _perform_place_search :97-140. Predictions and expected results:
// tests/mock_google_places.py and tests/test_ui.py test_google_api_calls.
// Widget threshold: static/src/address_autocomplete/google_address_autocomplete.js:63.

const MOCK_API_KEY = 'Tm9ib2R5IGV4cGVjdHMgdGhlIFNwYW5pc2ggaW5xdWlzaXRpb24gIQ==';

const PARIS_PREDICTIONS = [
  {
    description: 'Paris, France',
    matched_substrings: [{ length: 5, offset: 0 }],
    place_id: 'ChIJD7fiBh9u5kcRYJSMaMOCCwQ',
    types: ['locality', 'political', 'geocode'],
  },
  {
    description: 'Paris, TX, USA',
    matched_substrings: [{ length: 5, offset: 0 }],
    place_id: 'ChIJmysnFgZYSoYRSfPTL2YJuck',
    types: ['locality', 'political', 'geocode'],
  },
  {
    description: 'Paris, TN, USA',
    matched_substrings: [{ length: 5, offset: 0 }],
    place_id: 'ChIJ4zHP-Sije4gRBDEsVxunOWg',
    types: ['locality', 'political', 'geocode'],
  },
  {
    description: 'Paris, Brant, ON, Canada',
    matched_substrings: [{ length: 5, offset: 0 }],
    place_id: 'ChIJsamfQbVtLIgR-X18G75Hyi0',
    types: ['neighborhood', 'political', 'geocode'],
  },
  {
    description: 'Paris, KY, USA',
    matched_substrings: [{ length: 5, offset: 0 }],
    place_id: 'ChIJsU7_xMfKQ4gReI89RJn0-RQ',
    types: ['locality', 'political', 'geocode'],
  },
];

describe('shouldSearchPartialAddress', () => {
  test('searches only when the input is strictly longer than the minimum', () => {
    expect(shouldSearchPartialAddress('12345')).toBe(false);
    expect(shouldSearchPartialAddress('123456')).toBe(true);
    expect(shouldSearchPartialAddress('1234567890', 10)).toBe(false);
    expect(shouldSearchPartialAddress('12345678901', 10)).toBe(true);
  });

  test('counts code points like Python len', () => {
    // Five astral characters are ten UTF-16 units but a Python len of five,
    // so the default threshold of five is not exceeded.
    const fiveEmoji = '\u{1F600}\u{1F600}\u{1F600}\u{1F600}\u{1F600}';
    expect(shouldSearchPartialAddress(fiveEmoji)).toBe(false);
    expect(shouldSearchPartialAddress(fiveEmoji, 4)).toBe(true);
  });
});

describe('buildPlaceSearchParams', () => {
  test('matches the parameters asserted by test_google_api_calls', () => {
    expect(
      buildPlaceSearchParams('Bourlottes', {
        apiKey: MOCK_API_KEY,
        sessionId: 'some_client_session_token',
      }),
    ).toEqual({
      key: MOCK_API_KEY,
      fields: 'formatted_address,name',
      inputtype: 'textquery',
      types: 'address',
      input: 'Bourlottes',
      sessiontoken: 'some_client_session_token',
    });
  });

  test('adds country and language only when given', () => {
    const params = buildPlaceSearchParams('Bourlottes', {
      countryCode: 'BE',
      languageCode: 'fr',
    });
    expect(params.components).toBe('country:BE');
    expect(params.language).toBe('fr');
    expect(params.sessiontoken).toBeUndefined();
  });

  test('always includes the key entry, like the Odoo dict', () => {
    const params = buildPlaceSearchParams('Bourlottes');
    expect('key' in params).toBe(true);
    expect(params.key).toBeUndefined();
  });
});

describe('normalizePlaceSearchResponse', () => {
  test('maps predictions to the result shape asserted by test_google_api_calls', () => {
    expect(normalizePlaceSearchResponse({ predictions: PARIS_PREDICTIONS }, 'token')).toEqual({
      results: [
        { formatted_address: 'Paris, France', google_place_id: 'ChIJD7fiBh9u5kcRYJSMaMOCCwQ' },
        { formatted_address: 'Paris, TX, USA', google_place_id: 'ChIJmysnFgZYSoYRSfPTL2YJuck' },
        { formatted_address: 'Paris, TN, USA', google_place_id: 'ChIJ4zHP-Sije4gRBDEsVxunOWg' },
        {
          formatted_address: 'Paris, Brant, ON, Canada',
          google_place_id: 'ChIJsamfQbVtLIgR-X18G75Hyi0',
        },
        { formatted_address: 'Paris, KY, USA', google_place_id: 'ChIJsU7_xMfKQ4gReI89RJn0-RQ' },
      ],
      session_id: 'token',
    });
  });

  test('an error message does not change the results', () => {
    expect(
      normalizePlaceSearchResponse({
        error_message: 'quota',
        predictions: [{ description: 'Paris, France', place_id: '1' }],
      }),
    ).toEqual({
      results: [{ formatted_address: 'Paris, France', google_place_id: '1' }],
      session_id: undefined,
    });
  });

  test('missing predictions give an empty list', () => {
    expect(normalizePlaceSearchResponse({})).toEqual({ results: [], session_id: undefined });
  });
});

describe('performPlaceSearch', () => {
  const neverCalled = async (): Promise<GooglePlaceSearchResponse> => {
    throw new Error('must not be called');
  };

  test('a short input returns empty without calling Google', async () => {
    expect(
      await performPlaceSearch(
        { partialAddress: '12345', sessionId: 's' },
        { callGoogleRoute: neverCalled },
      ),
    ).toEqual({ results: [], session_id: 's' });
  });

  test('the request uses the autocomplete route and the built params', async () => {
    let seenRoute: string | undefined;
    let seenParams: PlaceSearchParams | undefined;
    await performPlaceSearch(
      { partialAddress: 'Bourlottes', apiKey: 'k', sessionId: 's' },
      {
        callGoogleRoute: async (route, params) => {
          seenRoute = route;
          seenParams = params;
          return { predictions: PARIS_PREDICTIONS };
        },
      },
    );
    expect(seenRoute).toBe('/autocomplete/json');
    expect(seenParams).toEqual({
      key: 'k',
      fields: 'formatted_address,name',
      inputtype: 'textquery',
      types: 'address',
      input: 'Bourlottes',
      sessiontoken: 's',
    });
  });

  test('a timeout or value error returns empty and is logged', async () => {
    const outcomes = await Promise.all(
      (['timeout', 'value'] as const).map(async (kind) => {
        const logged: unknown[] = [];
        const result = await performPlaceSearch(
          { partialAddress: 'Bourlottes', sessionId: 's' },
          {
            callGoogleRoute: async () => {
              throw new PlacesRequestError(kind, 'boom');
            },
            logError: (error) => logged.push(error),
          },
        );
        return { result, logged };
      }),
    );
    for (const { result, logged } of outcomes) {
      expect(result).toEqual({ results: [], session_id: 's' });
      expect(logged).toHaveLength(1);
    }
  });

  test('any other error propagates', async () => {
    await expect(
      performPlaceSearch(
        { partialAddress: 'Bourlottes' },
        {
          callGoogleRoute: async () => {
            throw new Error('network down');
          },
        },
      ),
    ).rejects.toThrow('network down');
  });

  test('an error message is logged but the results are returned', async () => {
    const logged: unknown[] = [];
    const result = await performPlaceSearch(
      { partialAddress: 'Bourlottes' },
      {
        callGoogleRoute: async () => ({
          error_message: 'quota',
          predictions: [{ description: 'Paris, France', place_id: '1' }],
        }),
        logError: (error) => logged.push(error),
      },
    );
    expect(logged).toEqual(['quota']);
    expect(result.results).toEqual([{ formatted_address: 'Paris, France', google_place_id: '1' }]);
  });
});
