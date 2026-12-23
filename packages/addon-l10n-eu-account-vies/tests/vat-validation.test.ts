import { describe, expect, test } from 'bun:test';

import {
  performViesValidation,
  planParentCompanyVies,
  shouldResetViesOnImport,
  vatRequiredValid,
  viesCommercialFields,
} from '@odoo/addon-l10n-eu-account-vies';

// Source: l10n_eu_account_vies/models/res_partner.py (Odoo 20 @ 67611077d3ee)
// and the addon tests test_vat_numbers.py.

describe('_compute_perform_vies_validation (res_partner.py:30-41)', () => {
  test('a VAT from another country than the company fiscal country applies', () => {
    expect(
      performViesValidation({
        vat: 'DE123456788',
        companyFiscalCountryCode: 'BE',
        vatCheckVies: true,
      }),
    ).toBe(true);
  });

  test('the prefix comparison is case-insensitive', () => {
    expect(
      performViesValidation({
        vat: 'be0477472701',
        companyFiscalCountryCode: 'BE',
        vatCheckVies: true,
      }),
    ).toBe(false);
  });

  test('the same country as the company does not apply', () => {
    expect(
      performViesValidation({
        vat: 'BE0477472701',
        companyFiscalCountryCode: 'BE',
        vatCheckVies: true,
      }),
    ).toBe(false);
  });

  test('no VAT or VIES disabled does not apply', () => {
    expect(
      performViesValidation({ vat: null, companyFiscalCountryCode: 'BE', vatCheckVies: true }),
    ).toBe(false);
    expect(
      performViesValidation({
        vat: 'BE0477472701',
        companyFiscalCountryCode: 'BE',
        vatCheckVies: false,
      }),
    ).toBe(false);
  });

  test('a company without a fiscal country compares against False', () => {
    expect(
      performViesValidation({
        vat: 'BE0477472701',
        companyFiscalCountryCode: null,
        vatCheckVies: true,
      }),
    ).toBe(true);
  });
});

describe('_get_vat_required_valid override (res_partner.py:182-192)', () => {
  const base = {
    baseVatRequiredValid: true,
    companyHasCountry: true,
    performViesValidation: true,
    companyCountryGroupCodes: ['EU'],
    partnerCountryHasForeignFiscalPosition: false,
    viesValid: true,
  };

  test('an EU company requires a VIES-valid VAT', () => {
    expect(vatRequiredValid(base)).toBe(true);
    expect(vatRequiredValid({ ...base, viesValid: false })).toBe(false);
  });

  test('a foreign fiscal position in the partner country requires it too', () => {
    expect(
      vatRequiredValid({
        ...base,
        companyCountryGroupCodes: [''],
        partnerCountryHasForeignFiscalPosition: true,
        viesValid: false,
      }),
    ).toBe(false);
  });

  test('outside the EU and without a foreign fiscal position the base answer stands', () => {
    expect(
      vatRequiredValid({ ...base, companyCountryGroupCodes: ['EFTA'], viesValid: false }),
    ).toBe(true);
  });

  test('a company without a country or without VIES validation skips the override', () => {
    expect(vatRequiredValid({ ...base, companyHasCountry: false, viesValid: false })).toBe(true);
    expect(vatRequiredValid({ ...base, performViesValidation: false, viesValid: false })).toBe(
      true,
    );
  });

  test('the base invalid answer stays invalid', () => {
    expect(vatRequiredValid({ ...base, baseVatRequiredValid: false })).toBe(false);
  });
});

describe('_commercial_fields (res_partner.py:26-28)', () => {
  test('vies_valid is appended without mutating the base list', () => {
    const base = ['name', 'vat'];
    expect(viesCommercialFields(base)).toEqual(['name', 'vat', 'vies_valid']);
    expect(base).toEqual(['name', 'vat']);
  });
});

describe('create/write import guard (res_partner.py:194-205)', () => {
  test('only a file import skips the compute', () => {
    expect(shouldResetViesOnImport({ import_file: true })).toBe(true);
    expect(shouldResetViesOnImport({ import_file: false })).toBe(false);
    expect(shouldResetViesOnImport({})).toBe(false);
  });
});

describe('_create_contact_parent_company (res_partner.py:207-212)', () => {
  test('a validated contact copies its value to the new company without recomputing', () => {
    expect(planParentCompanyVies({ hasNewCompany: true, partnerViesValid: true })).toEqual({
      removeToCompute: true,
      viesValid: true,
    });
  });

  test('nothing happens without a new company or with an invalid contact', () => {
    expect(planParentCompanyVies({ hasNewCompany: false, partnerViesValid: true })).toEqual({
      removeToCompute: false,
      viesValid: null,
    });
    expect(planParentCompanyVies({ hasNewCompany: true, partnerViesValid: false })).toEqual({
      removeToCompute: false,
      viesValid: null,
    });
  });
});
