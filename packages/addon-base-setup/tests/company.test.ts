import { describe, expect, test } from 'bun:test';

import { buildCompanyAction, computeCompanyInformations, isRootCompany } from '../index';

// Source: odoo-old/addons/base_setup/models/res_config_settings.py
// (Odoo 20 @ 67611077d3ee). No Odoo test covers these computes; expected
// values are transcribed from the source expressions.

describe('_compute_company_informations (:113-128)', () => {
  test('the full address block ends with the VAT on its own line', () => {
    expect(
      computeCompanyInformations({
        street: 'Rue X',
        street2: 'Suite 2',
        zip: '1000',
        city: 'Brussels',
        stateName: 'Brussels',
        countryName: 'Belgium',
        countryVatLabel: null,
        vat: 'BE0123',
      }),
    ).toBe('Rue X\nSuite 2\n1000 - Brussels\nBrussels\nBelgium\nVAT:  BE0123');
  });

  test('a zip without a city ends its line instead of joining one', () => {
    expect(computeCompanyInformations({ zip: '1000' })).toBe('1000\n');
    expect(computeCompanyInformations({ zip: '1000', city: 'Brussels' })).toBe('1000 - Brussels\n');
  });

  test('a city without a zip is just its line', () => {
    expect(computeCompanyInformations({ city: 'Brussels' })).toBe('Brussels\n');
  });

  test('street and street2 each end their line', () => {
    expect(computeCompanyInformations({ street: 'Rue X', street2: 'Suite 2' })).toBe(
      'Rue X\nSuite 2\n',
    );
  });

  test('the country vat label replaces the VAT fallback', () => {
    expect(
      computeCompanyInformations({
        countryName: 'Belgium',
        countryVatLabel: 'VAT Number',
        vat: 'BE0123',
      }),
    ).toBe('Belgium\nVAT Number:  BE0123');
  });

  test('no vat adds nothing, even with a country', () => {
    expect(computeCompanyInformations({ countryName: 'Belgium' })).toBe('Belgium');
  });

  test('the vat label falls back to VAT without a country', () => {
    expect(computeCompanyInformations({ vat: 'X1' })).toBe('\nVAT:  X1');
  });

  test('an empty company is an empty block', () => {
    expect(computeCompanyInformations({})).toBe('');
  });
});

describe('_compute_is_root_company (:130-133)', () => {
  test('no parent means root', () => {
    expect(isRootCompany(null)).toBe(true);
    expect(isRootCompany(undefined)).toBe(true);
  });

  test('a parent means not root', () => {
    expect(isRootCompany(3)).toBe(false);
  });
});

describe('open_company (:45-53)', () => {
  test('opens the current company form in the current target', () => {
    expect(buildCompanyAction(9)).toEqual({
      type: 'ir.actions.act_window',
      name: 'My Company',
      view_mode: 'form',
      res_model: 'res.company',
      res_id: 9,
      target: 'current',
    });
  });
});
