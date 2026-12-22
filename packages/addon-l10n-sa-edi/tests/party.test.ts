import { describe, expect, test } from 'bun:test';

import {
  addressNode,
  contactNode,
  partyNameNode,
  partyTaxSchemeRequired,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py:82-146
// with the partner values of tests/common.py:59-89.

const partner = {
  id: 42,
  name: 'Saud Ahmed',
  displayName: 'Saud Ahmed',
  street: '4557 King Salman St',
  street2: 'Neighbor!',
  city: 'Riyadh',
  zip: '94538',
  stateName: 'Riyadh',
  stateCode: 'RUH',
  countryCode: 'SA',
  countryName: 'Saudi Arabia',
  phone: '+966 55 666 6666',
  email: 'saudi.aramco@example.com',
  l10nSaEdiBuildingNumber: '1230',
  l10nSaEdiPlotIdentification: '2323',
};

describe('address node (zatca_ubl_mixin.py:127-146)', () => {
  test('copies the partner address and the ZATCA numbers', () => {
    expect(addressNode(partner)).toEqual({
      streetName: '4557 King Salman St',
      buildingNumber: '1230',
      plotIdentification: '2323',
      citySubdivisionName: 'Neighbor!',
      cityName: 'Riyadh',
      postalZone: '94538',
      countrySubentity: 'Riyadh',
      countrySubentityCode: 'RUH',
      addressLine: null,
      country: { identificationCode: 'SA', name: 'Saudi Arabia' },
    });
  });

  test('a non-partner record has empty building and plot numbers', () => {
    const node = addressNode(partner, false);
    expect(node.buildingNumber).toBe('');
    expect(node.plotIdentification).toBe('');
  });
});

describe('party tax scheme (zatca_ubl_mixin.py:98-110)', () => {
  test('a supplier with VAT has one', () => {
    expect(
      partyTaxSchemeRequired({ role: 'supplier', partnerCountryCode: 'DE', vat: 'DE123' }),
    ).toBe(true);
  });

  test('a foreign customer has none, a Saudi customer has one', () => {
    expect(
      partyTaxSchemeRequired({ role: 'customer', partnerCountryCode: 'DE', vat: 'DE123' }),
    ).toBe(false);
    expect(
      partyTaxSchemeRequired({
        role: 'customer',
        partnerCountryCode: 'SA',
        vat: '311111111111113',
      }),
    ).toBe(true);
  });

  test('an empty or slash VAT has none', () => {
    expect(partyTaxSchemeRequired({ role: 'supplier', vat: null })).toBe(false);
    expect(partyTaxSchemeRequired({ role: 'supplier', vat: '/' })).toBe(false);
  });
});

describe('party name and contact (zatca_ubl_mixin.py:94-96,114-122)', () => {
  test('the party name is the display name', () => {
    expect(partyNameNode(partner)).toEqual({ name: 'Saud Ahmed' });
  });

  test('the phone keeps digits and a leading plus', () => {
    expect(contactNode(partner)).toEqual({
      id: 42,
      name: 'Saud Ahmed',
      telephone: '+966556666666',
      electronicMail: 'saudi.aramco@example.com',
    });
    expect(contactNode({ ...partner, phone: null }).telephone).toBeNull();
    expect(contactNode({ ...partner, phone: '(966) 55-666' }).telephone).toBe('96655666');
  });
});
