import { describe, expect, test } from 'bun:test';

import { companyLegalData, computeHasVat, sirenFromVat } from '@odoo/addon-l10n-mq';

/** The stdnum.fr.siren.is_valid seam, pinned to one known-valid SIREN here. */
const isSirenValid = (siren: string): boolean => siren === '732829320';

describe('has_vat (odoo/addons/base/models/res_partner.py:941-945)', () => {
  test('a VAT is present unless it is empty or a placeholder', () => {
    expect(computeHasVat(null)).toBe(false);
    expect(computeHasVat(undefined)).toBe(false);
    expect(computeHasVat('')).toBe(false);
    expect(computeHasVat('/')).toBe(false);
    expect(computeHasVat('na')).toBe(false);
    expect(computeHasVat('NA')).toBe(false);
    expect(computeHasVat('FR44732829320')).toBe(true);
    expect(computeHasVat('MQ123')).toBe(true);
  });
});

describe('sirenFromVat (l10n_fr/models/res_partner.py:19-23)', () => {
  test('spaces are removed and the nine digits after the VAT key extracted', () => {
    expect(sirenFromVat('FR 44 732829320')).toBe('732829320');
    expect(sirenFromVat('fr44732829320')).toBe('732829320');
    expect(sirenFromVat('FR44 7328 293 20')).toBe('732829320');
  });

  test('a VAT that does not fully match gives null', () => {
    expect(sirenFromVat('FR4473282932')).toBe(null); // only 8 digits
    expect(sirenFromVat('DE44732829320')).toBe(null);
    expect(sirenFromVat('FR44A32829320')).toBe(null); // the 9 digits must be digits
    expect(sirenFromVat(null)).toBe(null);
    expect(sirenFromVat('')).toBe(null);
  });
});

describe('FEC company legal data (account_fr_fec_export_wizard.py:79-97)', () => {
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
    // MQ is a France country code for other helpers, but not for this one.
    expect(companyLegalData({ ...frCompany, countryCode: 'MQ', fiscalCountryGroupCodes: [] })).toBe(
      'FR44732829320',
    );
  });

  test('a non-French company keeps the whole VAT', () => {
    expect(companyLegalData({ ...frCompany, countryCode: 'DE', fiscalCountryGroupCodes: [] })).toBe(
      'FR44732829320',
    );
  });
});
