import { describe, expect, test } from 'bun:test';
import {
  deduceCountryCode,
  isCompanyFromCodiceFiscale,
  isItalianPartner,
  isPartnerPaForMove,
  isPublicAdministration,
  onchangeVat,
  partnerEdiValues,
  partnerExportCheck,
} from '@odoo/addon-l10n-it-edi';

const EUROPE = new Set(['IT', 'ES', 'FR', 'DE', 'NL', 'BE', 'PT', 'AT', 'LU', 'IE']);

describe('Italian partner helpers', () => {
  test('public administration needs an Italian 6-character destination code', () => {
    // tests/common.py italian_partner_b: pa_index '123456'.
    expect(isPublicAdministration({ countryCode: 'IT', paIndex: '123456' })).toBe(true);
    expect(isPublicAdministration({ countryCode: 'IT', paIndex: '1234567' })).toBe(false);
    expect(isPublicAdministration({ countryCode: 'FR', paIndex: '123456' })).toBe(false);
    expect(isPublicAdministration({ countryCode: 'IT', paIndex: false })).toBe(false);
  });

  test('a move treats a 7-character code as a PA partner too', () => {
    // account_move.py:194-198.
    expect(isPartnerPaForMove({ countryCode: 'IT', paIndex: '123456' })).toBe(true);
    expect(isPartnerPaForMove({ countryCode: 'IT', paIndex: '1234567' })).toBe(true);
    expect(isPartnerPaForMove({ countryCode: 'IT', paIndex: '123' })).toBe(false);
    expect(isPartnerPaForMove(null)).toBe(false);
  });

  test('is_italian accepts country, codice fiscale or an Italian VAT', () => {
    expect(isItalianPartner({ countryCode: 'IT' })).toBe(true);
    expect(isItalianPartner({ codiceFiscale: '00465840031' })).toBe(true);
    expect(isItalianPartner({ vat: 'IT00465840031' })).toBe(true);
    expect(isItalianPartner({ vat: '00465840031', countryCode: 'US' })).toBe(false);
    expect(isItalianPartner({})).toBe(false);
  });

  test('partner values normalize country, VAT, PA index and zip', () => {
    // tests/test_res_partner.py:89-197 (normalized data cases).
    const italy = partnerEdiValues({
      countryCode: 'IT',
      zip: '20100',
      paIndex: '1234567',
      name: 'Alessi',
    });
    expect(italy).toMatchObject({ pa_index: '1234567', zip: '20100', country_code: 'IT' });

    const france = partnerEdiValues({
      countryCode: 'FR',
      paIndex: '1234567',
      zip: '33344',
      europeCountryCodes: EUROPE,
    });
    expect(france).toMatchObject({ pa_index: 'XXXXXXX', zip: '00000' });

    expect(
      partnerEdiValues({
        countryCode: 'ES',
        vat: 'A95758389',
        codiceFiscale: false,
        europeCountryCodes: EUROPE,
      }),
    ).toMatchObject({ country_code: 'ES', vat: 'A95758389' });
    expect(
      partnerEdiValues({
        countryCode: 'ES',
        vat: 'ESA95758389',
        codiceFiscale: false,
        europeCountryCodes: EUROPE,
      }),
    ).toMatchObject({ country_code: 'ES', vat: 'A95758389' });
    expect(
      partnerEdiValues({
        countryCode: 'US',
        vat: '911-92-3333',
        codiceFiscale: false,
        europeCountryCodes: EUROPE,
      }),
    ).toMatchObject({ country_code: 'US', vat: '911-92-3333' });
    expect(
      partnerEdiValues({
        countryCode: 'FR',
        vat: 'FR 13542107651',
        codiceFiscale: false,
        europeCountryCodes: EUROPE,
      }),
    ).toMatchObject({ country_code: 'FR', vat: '13542107651' });
    expect(
      partnerEdiValues({
        countryCode: 'US',
        vat: false,
        codiceFiscale: false,
        europeCountryCodes: EUROPE,
      }),
    ).toMatchObject({ country_code: 'US', vat: 'OO99999999999' });
    expect(
      partnerEdiValues({
        countryCode: 'FR',
        vat: false,
        codiceFiscale: false,
        europeCountryCodes: EUROPE,
      }),
    ).toMatchObject({ country_code: 'FR', vat: '0000000' });
    expect(
      partnerEdiValues({
        countryCode: 'IT',
        vat: false,
        codiceFiscale: false,
        europeCountryCodes: EUROPE,
      }),
    ).toMatchObject({ country_code: 'IT', vat: false });
    expect(
      partnerEdiValues({
        countryCode: 'IT',
        vat: 'IT06289781004',
        codiceFiscale: 'IT06289781004',
        europeCountryCodes: EUROPE,
      }),
    ).toMatchObject({
      country_code: 'IT',
      codice_fiscale: '06289781004',
      vat: '06289781004',
    });
    expect(
      partnerEdiValues({
        countryCode: false,
        vat: false,
        codiceFiscale: 'MRTMTT91D08F205J',
        europeCountryCodes: EUROPE,
      }),
    ).toMatchObject({ country_code: 'IT', vat: false, codice_fiscale: 'MRTMTT91D08F205J' });
  });

  test('partner values are empty for a missing partner', () => {
    expect(partnerEdiValues(null)).toEqual({});
  });

  test('onchange_vat fills or clears the codice fiscale', () => {
    // tests/test_res_partner.py:70-86 (test_partner_l10n_it_codice_fiscale).
    expect(onchangeVat({ vat: 'IT12345676017' })).toBe('12345676017');
    expect(onchangeVat({ vat: 'IT12345676017', countryCode: 'IR' })).toBe(false);
    expect(onchangeVat({ vat: 'IT12345676017', countryCode: 'IT' })).toBe('12345676017');
    expect(onchangeVat({ vat: 'IT12345670017', countryCode: 'IT' })).toBe('12345670017');
  });

  test('is_company from the codice fiscale only applies to Italian VAT partners', () => {
    // tests/test_res_partner.py:199-213.
    const base = { vat: 'IT14475210960', countryCode: 'IT' };
    expect(isCompanyFromCodiceFiscale({ ...base, codiceFiscale: 'MRTMTT91D08F205J' })).toBe(false);
    expect(isCompanyFromCodiceFiscale({ ...base, codiceFiscale: '12345670546' })).toBe(true);
    expect(isCompanyFromCodiceFiscale({ ...base, codiceFiscale: 'IT12345670546' })).toBe(true);
    expect(isCompanyFromCodiceFiscale({ ...base, codiceFiscale: '' })).toBe(false);
    expect(isCompanyFromCodiceFiscale({ countryCode: 'IT', codiceFiscale: '12345670546' })).toBe(
      null,
    );
    expect(isCompanyFromCodiceFiscale({ vat: 'IT14475210960', countryCode: 'FR' })).toBe(null);
  });

  test('deduce_country_code prefers Italy when a codice fiscale is set', () => {
    expect(deduceCountryCode('MRTMTT91D08F205J', 'FR')).toBe('IT');
    expect(deduceCountryCode(false, 'FR')).toBe('FR');
  });

  test('export check reports missing data per partner', () => {
    const complete = {
      vat: 'IT00465840031',
      codiceFiscale: '93026890017',
      countryCode: 'IT',
      street: 'Via Privata Alessi 6',
      zip: '28887',
      city: 'Milan',
    };
    expect(partnerExportCheck([complete])).toEqual({});
    expect(Object.keys(partnerExportCheck([{ countryCode: 'IT' }]))).toEqual([
      'l10n_it_edi_partner_vat_codice_fiscale_missing',
      'l10n_it_edi_partner_address_missing',
    ]);
    const noAddress = {
      ...complete,
      street: false as const,
      street2: false as const,
      zip: false as const,
      city: false as const,
    };
    expect(partnerExportCheck([noAddress])).toEqual({
      l10n_it_edi_partner_address_missing: {
        message:
          'Partner(s) should have a complete address, verify their Street, City, Zipcode and Country.',
        records: [0],
      },
    });
    // partner_simplified refuses foreign and PA partners only.
    expect(
      partnerExportCheck(
        [{ ...complete, countryCode: 'US', codiceFiscale: false, vat: '00465840031' }],
        ['partner_simplified'],
      ),
    ).toHaveProperty('l10n_it_edi_partner_simplified');
    expect(
      partnerExportCheck([{ ...complete, paIndex: '123456' }], ['partner_simplified']),
    ).toHaveProperty('l10n_it_edi_partner_simplified');
    expect(
      partnerExportCheck([{ ...complete, paIndex: '1234567' }], ['partner_simplified']),
    ).toEqual({});
    // A street2 alone satisfies the address tuple.
    expect(partnerExportCheck([{ ...complete, street: false, street2: 'c/o Alessi' }])).toEqual({});
  });
});
