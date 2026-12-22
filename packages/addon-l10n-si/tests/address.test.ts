import { describe, expect, test } from 'bun:test';

import { formatSiAddress, SI_ADDRESS_FORMAT } from '../index';

describe('formatSiAddress', () => {
  // l10n_si/data/res_country_data.xml:24-27 and base res_partner._display_address
  // (odoo/addons/base/models/res_partner.py:1309-1341).
  test('keeps the format l10n_si assigns to base.si', () => {
    expect(SI_ADDRESS_FORMAT).toBe('%(street)s\n%(street2)s\n%(zip)s %(city)s\n%(country_name)s');
  });

  test('formats the demo company address', () => {
    expect(
      formatSiAddress({
        street: '39 Jamova cesta',
        city: 'Ljubljana',
        zip: '1102',
        countryName: 'Slovenia',
      }),
    ).toBe('39 Jamova cesta\n1102 Ljubljana\nSlovenia');
  });

  test('includes street2 between street and the zip line', () => {
    expect(
      formatSiAddress({
        street: '39 Jamova cesta',
        street2: 'Floor 2',
        city: 'Ljubljana',
        zip: '1102',
        countryName: 'Slovenia',
      }),
    ).toBe('39 Jamova cesta\nFloor 2\n1102 Ljubljana\nSlovenia');
  });

  test('drops empty lines and strips each line', () => {
    expect(formatSiAddress({ city: 'Ljubljana' })).toBe('Ljubljana');
    expect(formatSiAddress({ zip: '1102' })).toBe('1102');
    expect(formatSiAddress({})).toBe('');
  });

  test('collapses runs of two or more spaces', () => {
    expect(formatSiAddress({ street: 'Cesta   27', city: 'Kranj' })).toBe('Cesta 27\nKranj');
  });

  test('prepends the commercial company name when the partner has a parent', () => {
    expect(formatSiAddress({ parentName: 'SI Company', city: 'Ljubljana' })).toBe(
      'SI Company\nLjubljana',
    );
  });

  test('joins with a caller separator', () => {
    expect(formatSiAddress({ street: 'Cesta 27', city: 'Kranj' }, ' / ')).toBe('Cesta 27 / Kranj');
  });
});
