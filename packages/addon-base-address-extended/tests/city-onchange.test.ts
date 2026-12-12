import { describe, expect, test } from 'bun:test';

import { clearsCityOnCountryChange, planCityOnchange } from '../index';

// Odoo 20 source: odoo-old/addons/base_address_extended/models/res_partner.py
// _onchange_city_id :47-58 and _onchange_country_id :60-64.
// Odoo test cases: addons/base_address_extended/tests/test_street_fields.py
// test_parent_zip (test_street_fields.py:71-101) covers the parent zip guard.

describe('planCityOnchange', () => {
  test('a city sets the city name, state and zip', () => {
    expect(
      planCityOnchange({
        city: { id: 1n, name: 'Hampton Bays', zipcode: '11946', stateId: 7n },
        zip: null,
      }),
    ).toEqual({ city: 'Hampton Bays', stateId: 7n, zip: '11946' });
  });

  test('the parent zip guard keeps the current zip (test_parent_zip)', () => {
    // The child already shares the parent city and zip 11946000.
    expect(
      planCityOnchange({
        city: { id: 1n, name: 'Hampton Bays', zipcode: '11946' },
        parent: { cityId: 1n, zip: '11946000' },
        zip: '11946000',
      }),
    ).toEqual({ city: 'Hampton Bays' });
  });

  test('a different parent zip is overwritten', () => {
    expect(
      planCityOnchange({
        city: { id: 1n, name: 'Hampton Bays', zipcode: '11946' },
        parent: { cityId: 1n, zip: '99999' },
        zip: '11946000',
      }),
    ).toEqual({ city: 'Hampton Bays', zip: '11946' });
  });

  test('a different parent city is overwritten', () => {
    expect(
      planCityOnchange({
        city: { id: 1n, name: 'Hampton Bays', zipcode: '11946' },
        parent: { cityId: 2n, zip: '11946000' },
        zip: '11946000',
      }),
    ).toEqual({ city: 'Hampton Bays', zip: '11946' });
  });

  test('a city without a zip does not set one', () => {
    expect(planCityOnchange({ city: { id: 1n, name: 'New York' } })).toEqual({ city: 'New York' });
  });

  test('clearing the city on an existing record clears city, zip and state', () => {
    expect(planCityOnchange({ city: null, origin: true })).toEqual({
      city: null,
      stateId: null,
      zip: null,
    });
  });

  test('clearing the city on a new record changes nothing', () => {
    expect(planCityOnchange({ city: null, origin: false })).toEqual({});
  });
});

describe('clearsCityOnCountryChange', () => {
  test('a different country clears the city', () => {
    expect(clearsCityOnCountryChange(2n, 1n)).toBe(true);
  });

  test('the same country keeps the city', () => {
    expect(clearsCityOnCountryChange(1n, 1n)).toBe(false);
  });

  test('no country keeps the city', () => {
    expect(clearsCityOnCountryChange(null, 1n)).toBe(false);
  });

  test('a country with no city country clears the city', () => {
    expect(clearsCityOnCountryChange(1n, null)).toBe(true);
  });
});
