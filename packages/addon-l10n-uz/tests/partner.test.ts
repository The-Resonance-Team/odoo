import { describe, expect, test } from 'bun:test';

import {
  computeIsCompany,
  hasVat,
  isUzCompanyVat,
  UZ_COUNTRY_CODE,
  UZ_VAT_LENGTH,
  type UzPartnerCompanyValues,
} from '@odoo/addon-l10n-uz';

const partner = (
  values: Partial<UzPartnerCompanyValues> & Pick<UzPartnerCompanyValues, 'vat'>,
): UzPartnerCompanyValues => ({
  countryCode: 'UZ',
  isCommercialPartner: true,
  ...values,
});

describe('hasVat (base res_partner.py:942-945)', () => {
  test('accepts any non-empty VAT except the placeholders', () => {
    expect(hasVat('123456789')).toBe(true);
    expect(hasVat('UZ123')).toBe(true);
    expect(hasVat('')).toBe(false);
    expect(hasVat(' ')).toBe(true);
    expect(hasVat('/')).toBe(false);
    expect(hasVat('na')).toBe(false);
    expect(hasVat('NA')).toBe(false);
    expect(hasVat(null)).toBe(false);
    expect(hasVat(undefined)).toBe(false);
  });
});

describe('isUzCompanyVat (l10n_uz res_partner.py:11)', () => {
  test('is exactly a 9-character VAT on the commercial partner', () => {
    expect(UZ_COUNTRY_CODE).toBe('UZ');
    expect(UZ_VAT_LENGTH).toBe(9);
    expect(isUzCompanyVat('123456789', true)).toBe(true);
    expect(isUzCompanyVat('123456789', false)).toBe(false);
    expect(isUzCompanyVat('12345678', true)).toBe(false);
    expect(isUzCompanyVat('1234567890', true)).toBe(false);
    expect(isUzCompanyVat(null, true)).toBe(false);
  });

  test('checks length only, not digits', () => {
    expect(isUzCompanyVat('abcdefghi', true)).toBe(true);
  });
});

describe('computeIsCompany (l10n_uz res_partner.py:7-13)', () => {
  test('a UZ partner with a 9-character VAT and itself commercial is a company', () => {
    expect(computeIsCompany(partner({ vat: '203456789' }))).toBe(true);
  });

  test('a UZ partner with a 9-character VAT but a parent is not a company', () => {
    expect(computeIsCompany(partner({ vat: '203456789', isCommercialPartner: false }))).toBe(false);
  });

  test('a UZ partner with a non-9-character VAT is not a company', () => {
    expect(computeIsCompany(partner({ vat: '12345678' }))).toBe(false);
    expect(computeIsCompany(partner({ vat: '1234567890' }))).toBe(false);
    expect(computeIsCompany(partner({ vat: ' 123456789' }))).toBe(false);
  });

  test('a UZ partner without a usable VAT falls back to the base heuristic', () => {
    for (const vat of [null, undefined, '', '/', 'na', 'NA']) {
      expect(computeIsCompany(partner({ vat }))).toBe(false);
    }
  });

  test('a non-UZ partner keeps the base heuristic', () => {
    expect(computeIsCompany(partner({ countryCode: 'VN', vat: '123456789' }))).toBe(true);
    expect(
      computeIsCompany(
        partner({ countryCode: 'VN', vat: '123456789', isCommercialPartner: false }),
      ),
    ).toBe(false);
    expect(computeIsCompany(partner({ countryCode: 'VN', vat: null }))).toBe(false);
    expect(computeIsCompany(partner({ countryCode: null, vat: '12' }))).toBe(true);
  });

  test('a UZ partner with a 9-character VAT is held to the stricter rule', () => {
    // Base would say true; l10n_uz requires the commercial partner itself.
    expect(
      computeIsCompany({ countryCode: 'UZ', vat: '123456789', isCommercialPartner: false }),
    ).toBe(false);
  });
});
