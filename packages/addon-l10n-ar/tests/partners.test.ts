import { describe, expect, test } from 'bun:test';

import {
  L10nArError,
  commercialFields,
  ensureVat,
  fiscalPositionMatchesResponsibility,
  frontendWritableFields,
  mandatoryBillingAddressFields,
  parentResponsibilityFromContact,
  portalAdditionalIdentifiersWhitelist,
} from '@odoo/addon-l10n-ar';

describe('partner helpers (res_partner.py:113-168)', () => {
  test('a parent company inherits the contact responsibility', () => {
    // test_create_parent_keeps_afip_responsibility
    expect(
      parentResponsibilityFromContact({
        parentExists: true,
        contactResponsibility: 'l10n_ar.res_IVARI',
        parentResponsibility: null,
      }),
    ).toBe('l10n_ar.res_IVARI');
    expect(
      parentResponsibilityFromContact({
        parentExists: false,
        contactResponsibility: 'l10n_ar.res_IVARI',
        parentResponsibility: null,
      }),
    ).toBeNull();
    expect(
      parentResponsibilityFromContact({
        parentExists: true,
        contactResponsibility: null,
        parentResponsibility: 'l10n_ar.res_IVAE',
      }),
    ).toBe('l10n_ar.res_IVAE');
  });

  test('the AR fiscal-position predicate filters on responsibility types', () => {
    // account_fiscal_position.py:13-19
    expect(
      fiscalPositionMatchesResponsibility({
        companyCountryCode: 'AR',
        fposResponsibilityXmlids: [],
        partnerResponsibilityXmlid: null,
      }),
    ).toBe(true);
    expect(
      fiscalPositionMatchesResponsibility({
        companyCountryCode: 'AR',
        fposResponsibilityXmlids: ['l10n_ar.res_IVARI'],
        partnerResponsibilityXmlid: 'l10n_ar.res_IVARI',
      }),
    ).toBe(true);
    expect(
      fiscalPositionMatchesResponsibility({
        companyCountryCode: 'AR',
        fposResponsibilityXmlids: ['l10n_ar.res_IVARI'],
        partnerResponsibilityXmlid: 'l10n_ar.res_IVAE',
      }),
    ).toBe(false);
    expect(
      fiscalPositionMatchesResponsibility({
        companyCountryCode: 'US',
        fposResponsibilityXmlids: ['l10n_ar.res_IVARI'],
        partnerResponsibilityXmlid: null,
      }),
    ).toBeNull();
  });

  test('ensureVat demands a CUIT-identified partner with a VAT', () => {
    expect(
      ensureVat({ afipCode: '80', vat: '30111111118', partnerId: 7, partnerName: 'ADHOC' }),
    ).toBe('30111111118');
    expect(() =>
      ensureVat({ afipCode: '96', vat: '12345678', partnerId: 7, partnerName: 'ADHOC' }),
    ).toThrow(L10nArError);
    expect(() =>
      ensureVat({ afipCode: '80', vat: null, partnerId: 7, partnerName: 'ADHOC' }),
    ).toThrow('No VAT configured for partner [7] ADHOC');
  });

  test('mandatory address fields, portal whitelist and commercial fields', () => {
    expect([...mandatoryBillingAddressFields('AR', new Set(['name']))]).toEqual([
      'name',
      'l10n_ar_afip_responsibility_type_id',
    ]);
    expect(
      mandatoryBillingAddressFields('US', new Set(['name'])).has(
        'l10n_ar_afip_responsibility_type_id',
      ),
    ).toBe(false);
    expect([
      ...portalAdditionalIdentifiersWhitelist({
        companyFiscalCountryCode: 'AR',
        countryCode: 'AR',
        whitelist: new Set(),
      }),
    ]).toEqual(['PASSPORT', 'AR_CUIL', 'AR_DNI']);
    expect([
      ...portalAdditionalIdentifiersWhitelist({
        companyFiscalCountryCode: 'AR',
        countryCode: 'US',
        whitelist: new Set(),
      }),
    ]).toEqual(['PASSPORT']);
    expect([
      ...portalAdditionalIdentifiersWhitelist({
        companyFiscalCountryCode: 'US',
        countryCode: 'AR',
        whitelist: new Set(),
      }),
    ]).toEqual([]);
    expect(commercialFields(['name'])).toEqual(['name', 'l10n_ar_afip_responsibility_type_id']);
    expect([...frontendWritableFields(new Set())]).toEqual(['l10n_ar_afip_responsibility_type_id']);
  });
});
