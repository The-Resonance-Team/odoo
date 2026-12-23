import { describe, expect, test } from 'bun:test';

import { defaultPartnerId, isPeruvianCompany, peruvianCityData } from '@odoo/addon-l10n-pe-pos';

// Odoo 20 source: l10n_pe_pos/static/src/app/services/pos_store.js:6-21.
describe('POS store (pos_store.js)', () => {
  test('isPeruvianCompany reads the company country code', () => {
    expect(isPeruvianCompany({ country_id: { code: 'PE' } })).toBe(true);
    expect(isPeruvianCompany({ country_id: { code: 'CL' } })).toBe(false);
    expect(isPeruvianCompany({ country_id: null })).toBe(false);
    expect(isPeruvianCompany({})).toBe(false);
    expect(isPeruvianCompany(null)).toBe(false);
    expect(isPeruvianCompany(undefined)).toBe(false);
  });

  test('getDefaultPartnerId uses the anonymous final consumer only in Peru', () => {
    expect(defaultPartnerId(true, 7, 3)).toBe(7);
    expect(defaultPartnerId(false, 7, 3)).toBe(3);
    expect(defaultPartnerId(true, undefined, 3)).toBeUndefined();
  });

  test('processServerData exposes the city models only in Peru', () => {
    const cities = [{ id: 1 }];
    const districts = [{ id: 2 }];
    const data = { 'res.city': cities, 'l10n_pe.res.city.district': districts, other: 1 };

    const peru = peruvianCityData(data, true);
    expect(peru['res.city']).toBe(cities);
    expect(peru['l10n_pe.res.city.district']).toBe(districts);

    expect(peruvianCityData(data, false)).toEqual({});
  });
});
