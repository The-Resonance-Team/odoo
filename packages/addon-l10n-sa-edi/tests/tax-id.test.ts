import { describe, expect, test } from 'bun:test';

import {
  additionalIdentificationFromIdentifiers,
  additionalIdentifierWrite,
  checkOrganizationUnit,
  hasVat,
  isFourDigitNumber,
  partyIdentification,
  partyIdentificationNumber,
  singleSaIdentifierError,
  tinFromVat,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py:148-161,
// res_company.py:69-78, res_partner.py:34-52 and the partner values of
// tests/common.py:59-89 and test_edi_zatca.py:591-604.

describe('party identification (zatca_ubl_mixin.py:148-161)', () => {
  test('a foreign partner is identified by its alphanumeric VAT', () => {
    expect(
      partyIdentificationNumber({
        countryCode: 'DE',
        vat: 'DE 123-456/789',
        l10nSaEdiAdditionalIdentificationNumber: '999',
      }),
    ).toBe('DE123456789');
  });

  test('a foreign partner without VAT falls back to the additional number', () => {
    expect(
      partyIdentificationNumber({
        countryCode: 'US',
        vat: null,
        l10nSaEdiAdditionalIdentificationNumber: '999',
      }),
    ).toBe('999');
  });

  test('a Saudi TIN scheme uses the first 10 digits of VAT', () => {
    expect(
      partyIdentificationNumber({
        countryCode: 'SA',
        vat: '311111111111113',
        l10nSaEdiAdditionalIdentificationScheme: 'TIN',
        l10nSaEdiAdditionalIdentificationNumber: '353535353535353',
      }),
    ).toBe('3111111111');
  });

  test('another Saudi scheme keeps the additional number', () => {
    expect(
      partyIdentificationNumber({
        countryCode: 'SA',
        vat: '311111111111113',
        l10nSaEdiAdditionalIdentificationScheme: 'CRN',
        l10nSaEdiAdditionalIdentificationNumber: '353535353535353',
      }),
    ).toBe('353535353535353');
  });

  test('the scheme is OTH for foreign partners and the partner scheme otherwise', () => {
    expect(partyIdentification({ countryCode: 'DE', vat: 'DE123' })).toEqual({
      schemeId: 'OTH',
      number: 'DE123',
    });
    expect(
      partyIdentification({
        countryCode: 'SA',
        vat: '311111111111113',
        l10nSaEdiAdditionalIdentificationScheme: 'CRN',
        l10nSaEdiAdditionalIdentificationNumber: '3535',
      }),
    ).toEqual({ schemeId: 'CRN', number: '3535' });
  });

  test('no identification number means no node', () => {
    expect(partyIdentification({ countryCode: 'SA' })).toBeNull();
  });
});

describe('one Saudi identifier at a time (l10n_sa/models/res_partner.py:94-107)', () => {
  test('more than one SA identifier is refused', () => {
    expect(singleSaIdentifierError({ SA_CRN: '1' })).toBeNull();
    expect(singleSaIdentifierError({ SA_CRN: '1', SA_OTH: '2' })).toBe(
      'Only one Saudi Arabia identifier can be set at a time.',
    );
    expect(singleSaIdentifierError({ EU_VAT: 'DE1', SA_CRN: '1' })).toBeNull();
  });
});

describe('TIN from VAT (l10n_sa/models/res_partner.py:63-66)', () => {
  test('keeps the first ten digits', () => {
    expect(tinFromVat('311111111111113')).toBe('3111111111');
  });

  test('void placeholders give null', () => {
    expect(tinFromVat('/')).toBeNull();
    expect(tinFromVat(null)).toBeNull();
  });
});

describe('additional identifiers (res_partner.py:34-52)', () => {
  test('the first SA identifier provides scheme and number', () => {
    expect(
      additionalIdentificationFromIdentifiers({ SA_CRN: '2525252525252', SA_OTH: '1' }),
    ).toEqual({ scheme: 'CRN', number: '2525252525252' });
  });

  test('no SA identifier gives nulls', () => {
    expect(additionalIdentificationFromIdentifiers({ EU_VAT: 'DE123' })).toEqual({
      scheme: null,
      number: null,
    });
  });

  test('the inverse writes SA_scheme and keeps an empty number as false', () => {
    expect(additionalIdentifierWrite('CRN', '2525')).toEqual({ key: 'SA_CRN', value: '2525' });
    expect(additionalIdentifierWrite('CRN', '')).toEqual({ key: 'SA_CRN', value: false });
    expect(additionalIdentifierWrite(null, '2525')).toBeNull();
  });
});

describe('has_vat (odoo/addons/base/models/res_partner.py:942-945)', () => {
  test('only /, na and NA are void, N/A is not', () => {
    expect(hasVat('311111111111113')).toBe(true);
    expect(hasVat('N/A')).toBe(true);
    expect(hasVat('/')).toBe(false);
    expect(hasVat('na')).toBe(false);
    expect(hasVat('NA')).toBe(false);
    expect(hasVat(null)).toBe(false);
  });
});

describe('company organization unit (res_company.py:69-78)', () => {
  test('the test company VAT is valid', () => {
    expect(checkOrganizationUnit('311111111111113')).toBe(true);
    expect(checkOrganizationUnit('300000000000003')).toBe(true);
  });

  test('a VAT must be 15 digits starting and ending with 3', () => {
    expect(checkOrganizationUnit('31111111111111')).toBe(false);
    expect(checkOrganizationUnit('411111111111113')).toBe(false);
    expect(checkOrganizationUnit('311111111111114')).toBe(false);
    expect(checkOrganizationUnit('/')).toBe(false);
  });
});

describe('four-digit address numbers (res_partner.py:23-31)', () => {
  test('null is allowed and four digits are required', () => {
    expect(isFourDigitNumber(null)).toBe(true);
    expect(isFourDigitNumber('1234')).toBe(true);
    expect(isFourDigitNumber('123')).toBe(false);
    expect(isFourDigitNumber('12345')).toBe(false);
    expect(isFourDigitNumber('12a4')).toBe(false);
  });
});
