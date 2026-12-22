import { describe, expect, test } from 'bun:test';

import {
  COMPANY_SCHEMES,
  SA_ADDITIONAL_IDENTIFIERS_METADATA,
  SaError,
  assertSingleSaIdentifier,
  filterAvailableSaMetadata,
  getAllAdditionalIdentifiersMetadata,
  isCompanyFromIdentifiers,
  isVoidIdentifier,
  normalizeIdentifier,
  populateSaTinFromVat,
  tinFromVat,
  type SaIdentifierMetadata,
} from '@odoo/addon-l10n-sa';

// Ported from odoo-old/addons/l10n_sa/models/res_partner.py,
// odoo-old/addons/l10n_sa/tools/partner_identifiers.py and the two Odoo 20
// tests in tests/test_sa_additional_identifiers.py.
const OTHER: SaIdentifierMetadata = {
  help: 'Other identifier',
  label: 'Other',
  countries: ['XX'],
  sequence: 1,
};
const ALL = getAllAdditionalIdentifiersMetadata({ OTHER });

describe('SA partner identifier metadata (tools/partner_identifiers.py)', () => {
  test('declares all eleven Saudi schemes', () => {
    expect(Object.keys(SA_ADDITIONAL_IDENTIFIERS_METADATA)).toEqual([
      'SA_TIN',
      'SA_CRN',
      'SA_MOM',
      'SA_MLS',
      'SA_700',
      'SA_SAG',
      'SA_NAT',
      'SA_GCC',
      'SA_IQA',
      'SA_PAS',
      'SA_OTH',
    ]);
    expect(SA_ADDITIONAL_IDENTIFIERS_METADATA.SA_TIN).toEqual({
      placeholder: '3002707692 [Tax identification number]',
      help: 'Saudi Arabia Tax Identification Number',
      label: 'Tax Identification Number',
      category: 'TIN',
      countries: ['SA'],
      sequence: 10,
    });
    expect(SA_ADDITIONAL_IDENTIFIERS_METADATA.SA_OTH?.sequence).toBe(20);
    for (const metadata of Object.values(SA_ADDITIONAL_IDENTIFIERS_METADATA)) {
      expect(metadata.countries).toEqual(['SA']);
    }
  });

  test('the company schemes are the six Odoo ones', () => {
    expect([...COMPANY_SCHEMES].sort()).toEqual([
      'SA_700',
      'SA_CRN',
      'SA_MLS',
      'SA_MOM',
      'SA_OTH',
      'SA_SAG',
    ]);
  });

  test('_get_all_additional_identifiers_metadata merges over the base', () => {
    expect(getAllAdditionalIdentifiersMetadata({ OTHER })).toEqual({
      OTHER,
      ...SA_ADDITIONAL_IDENTIFIERS_METADATA,
    });
    expect(ALL.SA_CRN?.label).toBe('Commercial Registration Number');
  });
});

describe('normalizeIdentifier (odoo/tools/partner_identifiers.py:1074-1076)', () => {
  test('trims real values and voids placeholders', () => {
    expect(normalizeIdentifier('  311111111111113 ')).toBe('311111111111113');
    expect(normalizeIdentifier('')).toBeNull();
    expect(normalizeIdentifier(null)).toBeNull();
    for (const placeholder of ['/', 'na', 'NA', 'N/A', 'not applicable']) {
      expect(isVoidIdentifier(placeholder)).toBe(true);
      expect(normalizeIdentifier(placeholder)).toBeNull();
    }
  });
});

describe('_l10n_sa_get_tin_from_vat (res_partner.py:63-67)', () => {
  test('takes the first ten VAT digits', () => {
    expect(tinFromVat('311111111111113')).toBe('3111111111');
    expect(tinFromVat('  311111111111113 ')).toBe('3111111111');
    expect(tinFromVat('123')).toBe('123');
    expect(tinFromVat('')).toBeNull();
    expect(tinFromVat('/')).toBeNull();
  });
});

describe('_onchange_populate_sa_tin_from_vat (res_partner.py:69-79)', () => {
  test('fills an empty SA_TIN from the VAT', () => {
    expect(
      populateSaTinFromVat({ vat: '311111111111113', additionalIdentifiers: { SA_TIN: '' } }),
    ).toEqual({
      SA_TIN: '3111111111',
    });
  });

  test('does nothing without SA_TIN, with a set SA_TIN or without VAT', () => {
    expect(populateSaTinFromVat({ vat: '311111111111113', additionalIdentifiers: {} })).toBeNull();
    expect(
      populateSaTinFromVat({ vat: '311111111111113', additionalIdentifiers: { SA_TIN: '123' } }),
    ).toBeNull();
    expect(populateSaTinFromVat({ vat: '', additionalIdentifiers: { SA_TIN: '' } })).toBeNull();
    expect(populateSaTinFromVat({ vat: null, additionalIdentifiers: null })).toBeNull();
  });
});

describe('_compute_available_additional_identifiers_metadata (res_partner.py:11-35)', () => {
  test('a Saudi partner keeps only the Saudi schemes in use', () => {
    const result = filterAvailableSaMetadata({
      availableMetadata: { SA_TIN: ALL.SA_TIN!, SA_CRN: ALL.SA_CRN!, OTHER },
      allMetadata: ALL,
      partnerCountryCode: 'SA',
      companyCountryCode: 'SA',
      additionalIdentifiers: { SA_CRN: '1010123456' },
    });
    expect(Object.keys(result).sort()).toEqual(['OTHER', 'SA_CRN']);
  });

  test('a Saudi partner with no Saudi scheme in use keeps the metadata', () => {
    const available = { SA_TIN: ALL.SA_TIN!, OTHER };
    const result = filterAvailableSaMetadata({
      availableMetadata: available,
      allMetadata: ALL,
      partnerCountryCode: 'SA',
      companyCountryCode: 'SA',
      additionalIdentifiers: { OTHER: '1' },
    });
    expect(result).toEqual(available);
  });

  test('a non-Saudi partner of a Saudi company also gets SA_OTH', () => {
    const result = filterAvailableSaMetadata({
      availableMetadata: { OTHER },
      allMetadata: ALL,
      partnerCountryCode: 'US',
      companyCountryCode: 'SA',
      additionalIdentifiers: null,
    });
    expect(result).toEqual({ OTHER, SA_OTH: ALL.SA_OTH! });
  });

  test('a non-Saudi partner of a non-Saudi company is unchanged', () => {
    const available = { OTHER };
    const result = filterAvailableSaMetadata({
      availableMetadata: available,
      allMetadata: ALL,
      partnerCountryCode: 'US',
      companyCountryCode: 'US',
      additionalIdentifiers: null,
    });
    expect(result).toBe(available);
  });
});

describe('_compute_is_company (res_partner.py:37-61)', () => {
  test('a Saudi commercial partner without VAT and with a company scheme is a company', () => {
    expect(
      isCompanyFromIdentifiers({
        countryCode: 'SA',
        isCommercialPartner: true,
        hasVat: false,
        additionalIdentifiers: { SA_CRN: '1010123456' },
      }),
    ).toBe(true);
  });

  test('a VAT number or a non-commercial partner leaves the decision to super', () => {
    expect(
      isCompanyFromIdentifiers({
        countryCode: 'SA',
        isCommercialPartner: true,
        hasVat: true,
        additionalIdentifiers: { SA_CRN: '1010123456' },
      }),
    ).toBeNull();
    expect(
      isCompanyFromIdentifiers({
        countryCode: 'SA',
        isCommercialPartner: false,
        hasVat: false,
        additionalIdentifiers: { SA_CRN: '1010123456' },
      }),
    ).toBeNull();
  });

  test('a non-Saudi commercial partner with SA_OTH is a company', () => {
    expect(
      isCompanyFromIdentifiers({
        countryCode: 'US',
        isCommercialPartner: true,
        hasVat: false,
        additionalIdentifiers: { SA_OTH: 'X1' },
      }),
    ).toBe(true);
    expect(
      isCompanyFromIdentifiers({
        countryCode: 'US',
        isCommercialPartner: true,
        hasVat: false,
        additionalIdentifiers: {},
      }),
    ).toBeNull();
  });
});

describe('_clean_additional_identifiers (res_partner.py:87-100)', () => {
  test('only one Saudi identifier may be set at a time', () => {
    expect(() => assertSingleSaIdentifier({ SA_CRN: '1', OTHER: '2' })).not.toThrow();
    expect(() => assertSingleSaIdentifier({})).not.toThrow();
    expect(() => assertSingleSaIdentifier(null)).not.toThrow();
    let thrown: unknown;
    try {
      assertSingleSaIdentifier({ SA_CRN: '1', SA_MOM: '2' });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(SaError);
    expect((thrown as SaError).kind).toBe('validation');
    expect((thrown as SaError).code).toBe('multiple_sa_identifiers');
    expect((thrown as SaError).message).toBe(
      'Only one Saudi Arabia identifier can be set at a time.',
    );
  });
});
