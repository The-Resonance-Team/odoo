import { describe, expect, test } from 'bun:test';

import {
  L10N_SA_COMPANY_SCHEMES,
  isCompanyAfterAddressWrite,
  validateSaAddressValues,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/controllers/portal.py:7,27-78 and
// the Saudi address values of tests/common.py:59-80.

const base = {
  isSaCompany: true,
  addressType: 'billing',
  useDeliveryAsBilling: false,
  countryCode: 'SA',
};

describe('Saudi address validation (portal.py:27-62)', () => {
  test('a valid billing address has no error', () => {
    expect(
      validateSaAddressValues({
        ...base,
        addressValues: {
          vat: '311111111111113',
          l10nSaEdiBuildingNumber: '1234',
          l10nSaEdiPlotIdentification: '1234',
          l10nSaEdiAdditionalIdentificationScheme: 'TIN',
        },
      }),
    ).toEqual({ invalidFields: new Set(), missingFields: new Set(), errorMessages: [] });
  });

  test('outside a Saudi company or a Saudi billing address nothing is checked', () => {
    const invalid = { l10nSaEdiBuildingNumber: '12' };
    expect(
      validateSaAddressValues({ ...base, isSaCompany: false, addressValues: invalid })
        .errorMessages,
    ).toEqual([]);
    expect(
      validateSaAddressValues({ ...base, addressType: 'delivery', addressValues: invalid })
        .errorMessages,
    ).toEqual([]);
    expect(
      validateSaAddressValues({ ...base, countryCode: 'DE', addressValues: invalid }).errorMessages,
    ).toEqual([]);
    expect(
      validateSaAddressValues({
        ...base,
        addressType: 'delivery',
        useDeliveryAsBilling: true,
        addressValues: invalid,
      }).invalidFields.has('l10n_sa_edi_building_number'),
    ).toBe(true);
  });

  test('building and plot numbers are required with a VAT', () => {
    const result = validateSaAddressValues({
      ...base,
      addressValues: { vat: '311111111111113' },
    });
    expect(result.missingFields).toEqual(
      new Set(['l10n_sa_edi_building_number', 'l10n_sa_edi_plot_identification']),
    );
    expect(result.errorMessages).toEqual([
      'Building Number needs to be filled since the VAT is filled',
      'Secondary Number needs to be filled since the VAT is filled',
    ]);
  });

  test('building and plot numbers must be four digits', () => {
    const result = validateSaAddressValues({
      ...base,
      addressValues: {
        l10nSaEdiBuildingNumber: '123',
        l10nSaEdiPlotIdentification: '12345',
        l10nSaEdiAdditionalIdentificationScheme: 'TIN',
      },
    });
    expect(result.invalidFields).toEqual(
      new Set(['l10n_sa_edi_building_number', 'l10n_sa_edi_plot_identification']),
    );
    expect(result.errorMessages).toEqual([
      'Building Number needs to be four digits',
      'Secondary Number needs to be four digits',
    ]);
  });

  test('a filled identification scheme needs a number, except TIN', () => {
    const scheme = (value: string) =>
      validateSaAddressValues({
        ...base,
        addressValues: {
          l10nSaEdiBuildingNumber: '1234',
          l10nSaEdiPlotIdentification: '1234',
          l10nSaEdiAdditionalIdentificationScheme: value,
        },
      });
    expect(scheme('CRN').missingFields).toEqual(
      new Set(['l10n_sa_edi_additional_identification_number']),
    );
    expect(scheme('TIN').missingFields).toEqual(new Set());
  });
});

describe('company determination (portal.py:64-78)', () => {
  const partner = {
    countryCode: 'SA',
    isCommercialPartner: true,
    identificationNumber: '353535353535353',
    identificationScheme: 'CRN',
  };

  test('a VAT always makes a company', () => {
    expect(isCompanyAfterAddressWrite({ ...partner, vat: '311111111111113' })).toBe(true);
  });

  test('a Saudi commercial partner with a number and a company scheme is a company', () => {
    expect(isCompanyAfterAddressWrite({ ...partner, vat: null })).toBe(true);
    expect(isCompanyAfterAddressWrite({ ...partner, identificationScheme: 'NAT', vat: null })).toBe(
      false,
    );
    expect(isCompanyAfterAddressWrite({ ...partner, identificationNumber: null, vat: null })).toBe(
      false,
    );
  });

  test('the scheme set is the portal list', () => {
    expect([...L10N_SA_COMPANY_SCHEMES]).toEqual(['CRN', 'MOM', 'MLS', '700', 'SAG', 'OTH']);
  });
});
