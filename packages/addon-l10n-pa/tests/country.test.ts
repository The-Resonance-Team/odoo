import { describe, expect, test } from 'bun:test';

import {
  PA_ADDRESS_FORMAT,
  PA_COUNTRY_CODE,
  PA_ENFORCE_CITIES,
  paAddressFieldOrder,
} from '@odoo/addon-l10n-pa';

// Source: odoo-old/addons/l10n_pa/data/res_country_data.xml:4-7 and the base
// city-line reordering (odoo/addons/base/models/res_partner.py:187-196).

describe('PA country data', () => {
  test('country code, enforce_cities and address format are the XML values', () => {
    expect(PA_COUNTRY_CODE).toBe('PA');
    expect(PA_ENFORCE_CITIES).toBe(true);
    expect(PA_ADDRESS_FORMAT).toBe(
      '%(street)s\n%(street2)s\n%(l10n_pa_corregimiento_name)s\n%(city)s\n%(state_name)s\n%(country_name)s',
    );
  });

  test('the address form orders city, then zip, then state', () => {
    expect(
      paAddressFieldOrder(['street', 'street2', 'zip', 'city', 'state_id', 'country_id']),
    ).toEqual(['street', 'street2', 'city', 'zip', 'state_id', 'country_id']);
  });

  test('fields outside the city line keep their order', () => {
    expect(paAddressFieldOrder(['street', 'zip', 'city', 'country_id', 'state_id'])).toEqual([
      'street',
      'city',
      'zip',
      'state_id',
      'country_id',
    ]);
  });
});
