import { describe, expect, test } from 'bun:test';

import {
  PE_ADDITIONAL_IDENTIFIERS_METADATA,
  PE_FOREIGN_ID_SUNAT_CODE,
  PE_FOREIGN_VAT_SUNAT_CODE,
  PE_RUC_SUNAT_CODE,
  PE_SUNAT_CODES,
  TIN_CATEGORIES,
  calcPeDniCheckDigits,
  calcPeRucCheckDigit,
  computePeSunatIdentification,
  isValidPeDni,
  isValidPeRuc,
  peIdentifierLabel,
  portalAdditionalIdentifiersWhitelist,
  validatePeDni,
  validatePeRuc,
} from '@odoo/addon-l10n-pe';

// Vectors from python-stdnum's stdnum/pe/cui.py and stdnum/pe/ruc.py
// docstrings, plus the branches of res_partner.py:52-65 in Odoo 20
// (67611077d3ee).

describe('DNI / CUI validation (stdnum.pe.cui)', () => {
  test('an 8-digit CUI is valid and returned compacted', () => {
    expect(validatePeDni('10117410')).toEqual({ ok: true, value: '10117410' });
    expect(validatePeDni('1011 7410')).toEqual({ ok: true, value: '10117410' });
    expect(validatePeDni('1011-7410')).toEqual({ ok: true, value: '10117410' });
    expect(isValidPeDni('10117410')).toBe(true);
  });

  test('the optional 9th check character is a digit or a letter', () => {
    expect(calcPeDniCheckDigits('10117410')).toBe('2G');
    expect(validatePeDni('10117410-2')).toEqual({ ok: true, value: '101174102' });
    expect(validatePeDni('10117410G')).toEqual({ ok: true, value: '10117410G' });
    expect(validatePeDni('10117410g')).toEqual({ ok: true, value: '10117410G' });
    expect(validatePeDni('10117410H')).toEqual({ ok: false, error: 'invalid_checksum' });
    expect(validatePeDni('10117410-3')).toEqual({ ok: false, error: 'invalid_checksum' });
  });

  test('length and format errors are distinct', () => {
    expect(validatePeDni('1234567')).toEqual({ ok: false, error: 'invalid_length' });
    expect(validatePeDni('1234567890')).toEqual({ ok: false, error: 'invalid_length' });
    expect(validatePeDni('abcdefgh')).toEqual({ ok: false, error: 'invalid_format' });
    expect(validatePeDni('1011741X')).toEqual({ ok: false, error: 'invalid_format' });
    expect(isValidPeDni('')).toBe(false);
  });
});

describe('RUC validation (stdnum.pe.ruc)', () => {
  test('an 11-digit RUC with a known prefix and check digit is valid', () => {
    expect(calcPeRucCheckDigit('2051233379')).toBe('7');
    expect(validatePeRuc('20512333797')).toEqual({ ok: true, value: '20512333797' });
    expect(validatePeRuc('205123337 97')).toEqual({ ok: true, value: '20512333797' });
    expect(isValidPeRuc('20512333797')).toBe(true);
  });

  test('bad check digit, prefix, length and format', () => {
    expect(validatePeRuc('20512333798')).toEqual({ ok: false, error: 'invalid_checksum' });
    expect(validatePeRuc('30512333797')).toEqual({ ok: false, error: 'invalid_component' });
    expect(validatePeRuc('2051233379')).toEqual({ ok: false, error: 'invalid_length' });
    expect(validatePeRuc('2051233379X')).toEqual({ ok: false, error: 'invalid_format' });
    expect(isValidPeRuc('')).toBe(false);
  });
});

describe('SUNAT identification (_compute_l10n_pe_sunat_identification)', () => {
  test('the identifier-key table is SUNAT catálogo 06', () => {
    expect(PE_SUNAT_CODES).toEqual({
      PE_CPP: 'H',
      PE_DIC: 'A',
      PE_DNI: '1',
      PE_IDCR: 'B',
      PE_IN: 'D',
      PE_NDTD: '0',
      PE_PTP: 'F',
      PE_SP: 'G',
      PE_TAM: 'E',
      PE_TIN: 'C',
      PASSPORT: '7',
    });
    expect(TIN_CATEGORIES).toEqual(['TIN', 'VAT', 'GST']);
  });

  test('a known identifier key wins', () => {
    expect(computePeSunatIdentification({ key: 'PE_DNI', value: '40000004' })).toEqual({
      code: '1',
      value: '40000004',
    });
    expect(computePeSunatIdentification({ key: 'PASSPORT', value: 'X' }).code).toBe('7');
  });

  test('a PE tax category is a RUC', () => {
    expect(
      computePeSunatIdentification({ countries: ['PE'], category: 'TIN', value: '20462509236' }),
    ).toEqual({ code: PE_RUC_SUNAT_CODE, value: '20462509236' });
    expect(computePeSunatIdentification({ countries: ['PE'], category: 'VAT' }).code).toBe('6');
  });

  test('a non-tax category is a foreign id', () => {
    expect(computePeSunatIdentification({ countries: ['PE'], category: 'CN' }).code).toBe(
      PE_FOREIGN_ID_SUNAT_CODE,
    );
    expect(computePeSunatIdentification({ value: '123' }).code).toBe('4');
  });

  test('everything else is a foreign VAT number', () => {
    expect(computePeSunatIdentification({ countries: ['US'], category: 'VAT' }).code).toBe(
      PE_FOREIGN_VAT_SUNAT_CODE,
    );
    expect(computePeSunatIdentification({})).toEqual({ code: '0', value: null });
    expect(computePeSunatIdentification(null)).toEqual({ code: '0', value: null });
  });

  test('an unknown key falls through to the country/category rules', () => {
    expect(
      computePeSunatIdentification({ key: 'UNKNOWN', countries: ['PE'], category: 'TIN' }).code,
    ).toBe('6');
  });
});

describe('portal identifier whitelist (_get_portal_additional_identifiers_whitelist)', () => {
  test('a PE fiscal company adds PASSPORT; a PE address adds PE_DNI', () => {
    expect([
      ...portalAdditionalIdentifiersWhitelist({
        base: ['VAT'],
        companyFiscalCountryCode: 'PE',
        countryCode: 'PE',
      }),
    ]).toEqual(['VAT', 'PASSPORT', 'PE_DNI']);
    expect([
      ...portalAdditionalIdentifiersWhitelist({
        base: [],
        companyFiscalCountryCode: 'PE',
        countryCode: 'US',
      }),
    ]).toEqual(['PASSPORT']);
    expect([
      ...portalAdditionalIdentifiersWhitelist({
        base: ['VAT'],
        companyFiscalCountryCode: 'US',
        countryCode: 'PE',
      }),
    ]).toEqual(['VAT']);
  });

  test('the base set is not mutated', () => {
    const base = new Set(['VAT']);
    portalAdditionalIdentifiersWhitelist({ base, companyFiscalCountryCode: 'PE' });
    expect([...base]).toEqual(['VAT']);
  });
});

describe('additional identifier metadata', () => {
  test('the ten PE identifiers are registered', () => {
    expect(Object.keys(PE_ADDITIONAL_IDENTIFIERS_METADATA)).toEqual([
      'PE_CPP',
      'PE_DIC',
      'PE_DNI',
      'PE_IDCR',
      'PE_IN',
      'PE_NDTD',
      'PE_PTP',
      'PE_SP',
      'PE_TAM',
      'PE_TIN',
    ]);
    expect(PE_ADDITIONAL_IDENTIFIERS_METADATA.PE_DNI).toMatchObject({
      label: 'DNI',
      category: 'CN',
      countries: ['PE'],
      placeholder: '40000004',
    });
  });

  test('PE_DNI validates through the CUI validator', () => {
    const validate = PE_ADDITIONAL_IDENTIFIERS_METADATA.PE_DNI?.validationFunction;
    expect(validate?.('40000004-8')).toEqual({ ok: true, value: '400000048' });
    expect(validate?.('40000004-9')).toEqual({ ok: false, error: 'invalid_checksum' });
  });

  test('labels fall back to the English source term', () => {
    expect(peIdentifierLabel('PE_DNI')).toEqual({ en_US: 'DNI' });
    expect(peIdentifierLabel('NOPE')).toBeNull();
  });
});
