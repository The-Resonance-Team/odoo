import { describe, expect, test } from 'bun:test';

import { companyLegalData, computeHasVat, sirenFromVat } from '@odoo/addon-l10n-gp';

/** The stdnum.fr.siren.is_valid seam, pinned to one known-valid SIREN here. */
const isSirenValid = (siren: string): boolean => siren === '732829320';

describe('FEC company legal data (account_fr_fec_export_wizard.py:79-96)', () => {
  const frCompany = {
    countryCode: 'FR',
    vat: 'FR44732829320',
    isSirenValid,
  } as const;

  test('no VAT exports an empty legal id', () => {
    expect(companyLegalData({ ...frCompany, vat: null, fiscalCountryGroupCodes: [] })).toBe('');
    expect(companyLegalData({ ...frCompany, vat: '/', fiscalCountryGroupCodes: [] })).toBe('');
  });

  test('a DOM-TOM fiscal country exports no SIREN even with a valid VAT', () => {
    expect(companyLegalData({ ...frCompany, fiscalCountryGroupCodes: ['DOM-TOM'] })).toBe('');
    expect(companyLegalData({ ...frCompany, fiscalCountryGroupCodes: ['SEPA', 'DOM-TOM'] })).toBe(
      '',
    );
  });

  test('a French company with a 13+ char VAT and a valid SIREN exports the SIREN', () => {
    expect(companyLegalData({ ...frCompany, fiscalCountryGroupCodes: ['SEPA'] })).toBe('732829320');
    expect(companyLegalData({ ...frCompany, fiscalCountryGroupCodes: null })).toBe('732829320');
  });

  test('an invalid SIREN keeps the whole VAT', () => {
    expect(
      companyLegalData({
        ...frCompany,
        vat: 'FR44123456789',
        fiscalCountryGroupCodes: [],
      }),
    ).toBe('FR44123456789');
  });

  test('a VAT shorter than 13 characters keeps the whole VAT', () => {
    expect(
      companyLegalData({ ...frCompany, vat: 'FR1234567890', fiscalCountryGroupCodes: [] }),
    ).toBe('FR1234567890');
  });

  test('only the exact country code FR slices a SIREN', () => {
    // GP is a France country code for other helpers, but not for this one.
    expect(companyLegalData({ ...frCompany, countryCode: 'GP', fiscalCountryGroupCodes: [] })).toBe(
      'FR44732829320',
    );
  });

  test('a non-French company keeps the whole VAT', () => {
    expect(companyLegalData({ ...frCompany, countryCode: 'DE', fiscalCountryGroupCodes: [] })).toBe(
      'FR44732829320',
    );
  });

  test('the VAT helpers agree with the legal-data branches', () => {
    expect(computeHasVat(frCompany.vat)).toBe(true);
    expect(sirenFromVat(frCompany.vat)).toBe('732829320');
  });
});
