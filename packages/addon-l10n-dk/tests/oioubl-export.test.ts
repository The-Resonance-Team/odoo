import { describe, expect, test } from 'bun:test';

import {
  OIOUBL_21_BUILDER,
  oioublBuilderFromXmlTree,
  oioublDefaultInvoiceEdiFormat,
  oioublEdiBuilder,
  oioublExportConstraints,
  oioublFormatsInfo,
  oioublImportFileType,
  oioublNeedUblCiiXml,
  oioublSuggestedInvoiceEdiFormat,
  type OioublExportPartner,
} from '../index';

const partner = (overrides: Partial<OioublExportPartner> = {}): OioublExportPartner => ({
  displayName: 'Partner',
  street: 'Paradisæblevej, 10',
  countryCode: 'DK',
  vat: 'DK12345674',
  siret: null,
  cvr: null,
  ...overrides,
});

describe('OIOUBL export constraints', () => {
  test('a complete supplier and customer produce no OIOUBL message', () => {
    const constraints = oioublExportConstraints({
      supplier: partner({ displayName: 'My Co', cvr: '12345674' }),
      customer: partner(),
    });
    expect(constraints.messages).toEqual({});
    expect(constraints.vatRequired).toEqual({ supplier: true, customer: true });
  });

  test('a missing street number names the partner', () => {
    expect(
      oioublExportConstraints({
        supplier: partner({ displayName: 'My Co', street: 'Paradisæblevej', cvr: '1' }),
        customer: partner(),
      }).messages,
    ).toEqual({
      oioubl21_supplier_building_number_required:
        "The following partner's street number is missing: My Co",
    });
    expect(
      oioublExportConstraints({
        supplier: partner({ cvr: '1' }),
        customer: partner({ displayName: 'Kunde', street: 'Gade' }),
      }).messages,
    ).toEqual({
      oioubl21_customer_building_number_required:
        "The following partner's street number is missing: Kunde",
    });
  });

  test('a French partner needs a SIRET', () => {
    expect(
      oioublExportConstraints({
        supplier: partner({ cvr: '1' }),
        customer: partner({ displayName: 'FR Partner', countryCode: 'FR', street: 'Rue 1' }),
      }).messages,
    ).toEqual({
      oioubl21_siret_required_for_french_partner:
        'A SIRET is required for the french partner: FR Partner',
    });
    expect(
      oioublExportConstraints({
        supplier: partner({ cvr: '1' }),
        customer: partner({ countryCode: 'FR', siret: '40678483500521' }),
      }).messages,
    ).toEqual({});
  });

  test('the supplier CVR is required and VAT presence is reported', () => {
    const constraints = oioublExportConstraints({
      supplier: partner({ displayName: 'My Co', vat: null }),
      customer: partner(),
    });
    expect(constraints.messages).toEqual({
      oioubl21_supplier_cvr_required: 'The Danish CVR is required for the supplier: My Co',
    });
    expect(constraints.vatRequired).toEqual({ supplier: false, customer: true });
  });
});

describe('OIOUBL format decisions', () => {
  test('OIOUBL selects its own builder and is DK-only, not Peppol', () => {
    expect(oioublEdiBuilder('oioubl_21')).toBe(OIOUBL_21_BUILDER);
    expect(oioublEdiBuilder('ubl_bis3')).toBeNull();
    expect(oioublFormatsInfo()).toEqual({
      oioubl_21: { countries: ['DK'], onPeppol: false },
    });
    expect(oioublSuggestedInvoiceEdiFormat('DK')).toBe('oioubl_21');
    expect(oioublSuggestedInvoiceEdiFormat('BE')).toBeNull();
  });

  test('identifies OIOUBL from the XML tree or the customization id', () => {
    expect(oioublBuilderFromXmlTree('OIOUBL-2.1')).toBe(OIOUBL_21_BUILDER);
    expect(oioublBuilderFromXmlTree('urn:cen.eu:en16931:2017')).toBeNull();
    expect(oioublBuilderFromXmlTree(null)).toBeNull();
    expect(oioublImportFileType({ hasXmlTree: true, customizationId: 'OIOUBL-2.1' })).toBe(
      OIOUBL_21_BUILDER,
    );
    expect(oioublImportFileType({ hasXmlTree: false, customizationId: 'OIOUBL-2.1' })).toBeNull();
    expect(oioublImportFileType({ hasXmlTree: true, customizationId: 'other' })).toBeNull();
  });

  test('OIOUBL needs a VAT and a valid endpoint before generating XML', () => {
    const base = { baseNeed: true, ublCiiFormat: 'oioubl_21', commercialPartnerVat: 'DK12345674' };
    expect(oioublNeedUblCiiXml({ ...base, verificationState: 'valid' })).toBe(true);
    expect(oioublNeedUblCiiXml({ ...base, verificationState: 'not_valid' })).toBe(false);
    expect(
      oioublNeedUblCiiXml({ ...base, commercialPartnerVat: null, verificationState: 'valid' }),
    ).toBe(false);
    expect(
      oioublNeedUblCiiXml({
        baseNeed: false,
        ublCiiFormat: 'ubl_bis3',
        commercialPartnerVat: null,
        verificationState: null,
      }),
    ).toBe(false);
    expect(
      oioublNeedUblCiiXml({
        baseNeed: true,
        ublCiiFormat: 'ubl_bis3',
        commercialPartnerVat: null,
        verificationState: null,
      }),
    ).toBe(true);
  });

  test('Nemhandel sending defaults to OIOUBL 2.1', () => {
    expect(oioublDefaultInvoiceEdiFormat(['nemhandel'])).toBe('oioubl_21');
    expect(oioublDefaultInvoiceEdiFormat(['email'])).toBeNull();
    expect(oioublDefaultInvoiceEdiFormat([])).toBeNull();
  });
});
