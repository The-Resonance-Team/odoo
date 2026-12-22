import { describe, expect, test } from 'bun:test';

import {
  ETA_DEFAULT_INVOICING_THRESHOLD,
  etaPartnerTaxType,
  hasEtaMissingAddressData,
  prepareEtaAddressData,
} from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/addons/l10n_eg_edi_eta/models/res_partner.py:6-33 and
// models/account_move.py:654-673 (Odoo 20 @ 67611077d3ee).
describe('etaPartnerTaxType (res_partner.py:24-29)', () => {
  test('issuer is a business, Egyptian company business, Egyptian individual person, foreign F', () => {
    expect(etaPartnerTaxType({ countryCode: 'US', isCompany: false }, true)).toBe('B');
    expect(etaPartnerTaxType({ countryCode: 'EG', isCompany: true })).toBe('B');
    expect(etaPartnerTaxType({ countryCode: 'EG', isCompany: false })).toBe('P');
    expect(etaPartnerTaxType({ countryCode: 'US', isCompany: true })).toBe('F');
    expect(etaPartnerTaxType({ countryCode: null, isCompany: true })).toBe('F');
  });
});

describe('hasEtaMissingAddressData (res_partner.py:14-22)', () => {
  const company = {
    street: '12th dec. street',
    city: 'Iswan',
    countryCode: 'EG',
    buildingNo: '12',
    vat: '123456789',
    commercialCountryCode: 'EG',
    commercialIsCompany: true,
  };

  test('a complete Egyptian company has nothing missing', () => {
    expect(hasEtaMissingAddressData(company)).toBe(false);
  });

  test('building number is required for an Egyptian partner', () => {
    expect(hasEtaMissingAddressData({ ...company, buildingNo: null })).toBe(true);
  });

  test('a business needs a VAT number and the basic fields', () => {
    expect(hasEtaMissingAddressData({ ...company, vat: null })).toBe(true);
    expect(hasEtaMissingAddressData({ ...company, street: null })).toBe(true);
    expect(hasEtaMissingAddressData({ ...company, city: null })).toBe(true);
    expect(hasEtaMissingAddressData({ ...company, countryCode: null })).toBe(true);
  });

  test('an Egyptian individual below the threshold needs no VAT', () => {
    const individual = { ...company, vat: null, commercialIsCompany: false };
    expect(hasEtaMissingAddressData(individual)).toBe(false);
    expect(hasEtaMissingAddressData(individual, { isInvoice: true })).toBe(false);
  });

  test('an individual invoice at the threshold returns the national identifier itself', () => {
    // Odoo returns all(fields) and _get_additional_identifier(...) here, so
    // the truthiness is inverted: a missing NIN reports complete and a present
    // one reports missing. The quirk is preserved, not fixed.
    const individual = {
      ...company,
      vat: null,
      commercialIsCompany: false,
      invoiceAmountTotal: ETA_DEFAULT_INVOICING_THRESHOLD,
    };
    expect(hasEtaMissingAddressData(individual, { isInvoice: true })).toBe(false);
    expect(
      hasEtaMissingAddressData(
        { ...individual, additionalIdentifier: 'EG-NIN' },
        { isInvoice: true },
      ),
    ).toBe(true);
  });

  test('the issuer branch is checked like a business', () => {
    expect(hasEtaMissingAddressData({ ...company, vat: null }, { issuer: true })).toBe(true);
  });
});

describe('prepareEtaAddressData (account_move.py:654-673)', () => {
  const partner = {
    name: 'partner_a',
    street: '12th dec. street',
    street2: 'apt 5',
    city: 'Iswan',
    zip: '33445',
    stateName: 'Cairo',
    countryCode: 'EG',
    buildingNo: '12',
    vat: '123456789',
    commercialCountryCode: 'EG',
    commercialIsCompany: true,
  };

  test('the receiver payload', () => {
    expect(prepareEtaAddressData(partner)).toEqual({
      address: {
        country: 'EG',
        governate: 'Cairo',
        regionCity: 'Iswan',
        street: '12th dec. street apt 5',
        buildingNumber: '12',
        postalCode: '33445',
      },
      name: 'partner_a',
      type: 'B',
      id: '123456789',
    });
  });

  test('the issuer payload adds the branch id', () => {
    expect(prepareEtaAddressData(partner, { issuer: true, branchIdentifier: '0' })).toMatchObject({
      address: { branchID: '0' },
      type: 'B',
      id: '123456789',
    });
    expect(prepareEtaAddressData(partner, { issuer: true })).toMatchObject({
      address: { branchID: '' },
    });
  });

  test('an individual has no id and unset address parts are empty', () => {
    const individual = prepareEtaAddressData({
      ...partner,
      name: 'عميل 1',
      vat: null,
      street: null,
      street2: null,
      city: null,
      zip: null,
      stateName: null,
      buildingNo: null,
      commercialIsCompany: false,
    });
    expect(individual).toEqual({
      address: {
        country: 'EG',
        governate: '',
        regionCity: '',
        street: '',
        buildingNumber: '',
        postalCode: '',
      },
      name: 'عميل 1',
      type: 'P',
    });
  });
});
