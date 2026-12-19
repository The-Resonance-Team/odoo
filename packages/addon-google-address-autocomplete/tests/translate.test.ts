import { describe, expect, test } from 'bun:test';

import {
  translateGoogleToStandard,
  type AddressResolvers,
  type CityRef,
  type GoogleAddressComponent,
  type RecordRef,
} from '../index';

// Odoo 20 source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// _translate_google_to_standard :44-81.

function component(type: string, longName: string, shortName = longName): GoogleAddressComponent {
  return { type, long_name: longName, short_name: shortName };
}

interface StubCalls {
  countries: string[];
  states: { countryId: bigint | null; code: string; name: string }[];
  cities: { name: string | undefined; countryId: bigint | null }[];
}

function stubResolvers(
  options: {
    country?: RecordRef | null;
    states?: readonly RecordRef[];
    city?: CityRef | null;
  } = {},
): { resolve: AddressResolvers; calls: StubCalls } {
  const calls: StubCalls = { countries: [], states: [], cities: [] };
  return {
    calls,
    resolve: {
      findCountryByCode(code) {
        calls.countries.push(code);
        return options.country ?? null;
      },
      findCountryStates(query) {
        calls.states.push(query);
        return options.states ?? [];
      },
      findCityByName(name, countryId) {
        calls.cities.push({ name, countryId });
        return options.city ?? null;
      },
    },
  };
}

describe('translateGoogleToStandard', () => {
  test('fills the standard fields of the Australia details mock', () => {
    // Components of tests/mock_google_places.py, already sorted and typed.
    const fields = [
      component('country', 'Australia', 'AU'),
      component('street_number', '48'),
      component('locality', 'Pyrmont'),
      component('route', 'Pirrama Road'),
      component('postal_code', '2009'),
      component('administrative_area_level_1', 'New South Wales', 'NSW'),
      component('administrative_area_level_2', 'City of Sydney'),
    ];
    const { resolve, calls } = stubResolvers({
      country: [14n, 'Australia'],
      states: [[3n, 'New South Wales']],
    });
    expect(translateGoogleToStandard(fields, resolve)).toEqual({
      country: [14n, 'Australia'],
      number: '48',
      city: 'Pyrmont',
      street: 'Pirrama Road',
      zip: '2009',
      state: [3n, 'New South Wales'],
    });
    expect(calls.countries).toEqual(['AU']);
    expect(calls.states).toEqual([{ countryId: 14n, code: 'NSW', name: 'New South Wales' }]);
  });

  test('skips a state when no country key was assigned yet', () => {
    // administrative_area_level_1 maps to ['state', 'city']: the state is
    // skipped but the same component still fills city.
    const { resolve, calls } = stubResolvers();
    expect(
      translateGoogleToStandard(
        [component('administrative_area_level_1', 'Alabama', 'AL')],
        resolve,
      ),
    ).toEqual({ city: 'Alabama' });
    expect(calls.states).toEqual([]);
  });

  test('an unresolved country still assigns the country key', () => {
    // Odoo stores [country.id, country.name] even for an empty recordset,
    // so 'country' in standard_data is true and the state search runs.
    const { resolve, calls } = stubResolvers({ country: null });
    const result = translateGoogleToStandard(
      [
        component('country', 'Nowhere', 'ZZ'),
        component('administrative_area_level_1', 'Somewhere', 'SW'),
      ],
      resolve,
    );
    expect(result.country).toBeNull();
    expect(calls.states).toEqual([{ countryId: null, code: 'SW', name: 'Somewhere' }]);
  });

  test('the first occurrence of a standard field wins', () => {
    const { resolve } = stubResolvers();
    expect(
      translateGoogleToStandard(
        [component('locality', 'First'), component('postal_town', 'Second')],
        resolve,
      ),
    ).toEqual({ city: 'First' });
  });

  test('a state is kept only when exactly one match exists', () => {
    const fields = [
      component('country', 'United States', 'US'),
      component('administrative_area_level_1', 'Alabama', 'AL'),
    ];
    const twoMatches = stubResolvers({
      country: [1n, 'United States'],
      states: [
        [2n, 'Alabama'],
        [3n, 'Alabama County'],
      ],
    });
    expect(translateGoogleToStandard(fields, twoMatches.resolve).state).toBeUndefined();

    const oneMatch = stubResolvers({
      country: [1n, 'United States'],
      states: [[2n, 'Alabama']],
    });
    expect(translateGoogleToStandard(fields, oneMatch.resolve).state).toEqual([2n, 'Alabama']);
  });

  test('a resolved city adds city_id and derives a missing state', () => {
    const { resolve } = stubResolvers({
      city: { id: 7n, name: 'Ramillies', state: [8n, 'Brabant Wallon'] },
    });
    expect(translateGoogleToStandard([component('locality', 'Ramillies')], resolve)).toEqual({
      city: 'Ramillies',
      city_id: [7n, 'Ramillies'],
      state: [8n, 'Brabant Wallon'],
    });
  });

  test('a city does not override an existing state', () => {
    const { resolve } = stubResolvers({
      country: [1n, 'Belgium'],
      states: [[9n, 'Walloon Brabant']],
      city: { id: 7n, name: 'Ramillies', state: [8n, 'Brabant Wallon'] },
    });
    const result = translateGoogleToStandard(
      [
        component('country', 'Belgium', 'BE'),
        component('administrative_area_level_1', 'Walloon Brabant', 'WBR'),
        component('locality', 'Ramillies'),
      ],
      resolve,
    );
    expect(result.state).toEqual([9n, 'Walloon Brabant']);
    expect(result.city_id).toEqual([7n, 'Ramillies']);
  });

  test('the city search receives the final city name and country id', () => {
    const { resolve, calls } = stubResolvers({ country: [5n, 'France'] });
    translateGoogleToStandard(
      [component('country', 'France', 'FR'), component('locality', 'Paris')],
      resolve,
    );
    expect(calls.cities).toEqual([{ name: 'Paris', countryId: 5n }]);
  });
});
