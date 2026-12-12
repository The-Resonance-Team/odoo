import { describe, expect, test } from 'bun:test';

import { computeCityDisplayName } from '../index';

// Odoo 20 source: odoo-old/addons/base_address_extended/models/res_city.py
// _compute_display_name :20-26. The addon has no Odoo test for this compute;
// the expected values are transcribed from the source branches.

describe('computeCityDisplayName', () => {
  test('a city without a zip is its name', () => {
    expect(computeCityDisplayName({ name: 'Brussels' })).toBe('Brussels');
  });

  test('a city with a zip is "name (zip)"', () => {
    expect(computeCityDisplayName({ name: 'Brussels', zipcode: '1000' })).toBe('Brussels (1000)');
  });

  test('the formatted context appends the vertical-tab state suffix', () => {
    expect(
      computeCityDisplayName({
        name: 'Brussels',
        zipcode: '1000',
        stateName: 'Brussels',
        formattedDisplayName: true,
      }),
    ).toBe('Brussels (1000) \v--Brussels--');
  });

  test('the formatted context without a state keeps the plain name', () => {
    expect(
      computeCityDisplayName({
        name: 'Brussels',
        zipcode: '1000',
        stateName: null,
        formattedDisplayName: true,
      }),
    ).toBe('Brussels (1000)');
  });

  test('without the formatted context the state is ignored', () => {
    expect(
      computeCityDisplayName({ name: 'Brussels', zipcode: '1000', stateName: 'Brussels' }),
    ).toBe('Brussels (1000)');
  });

  test('an empty zip is treated as no zip', () => {
    expect(computeCityDisplayName({ name: 'Brussels', zipcode: '' })).toBe('Brussels');
  });
});
