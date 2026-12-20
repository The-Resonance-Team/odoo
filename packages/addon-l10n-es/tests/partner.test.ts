import { describe, expect, test } from 'bun:test';

import {
  ES_ADDITIONAL_IDENTIFIERS,
  additionalIdentifierType,
  ediPartnerInfo,
  esAdditionalIdentifiersForCompany,
  hasPartnerIdentification,
  isCompanyForEsPartner,
  isForeignPartner,
  isFreelancer,
  splitVat,
  type EsPartnerIdentification,
} from '@odoo/addon-l10n-es';

const ES = 'ES';
const BE = 'BE'; // EU member
const US = 'US'; // non-EU

function partner(values: Partial<EsPartnerIdentification> = {}): EsPartnerIdentification {
  return { countryCode: null, vat: null, ...values };
}

describe('splitVat', () => {
  test('reads the country prefix from the VAT', () => {
    expect(splitVat('ESA12345674')).toEqual({ countryCode: 'ES', number: 'A12345674' });
    expect(splitVat('BE0477472701')).toEqual({ countryCode: 'BE', number: '0477472701' });
  });

  test('a default country wins over the prefix and lowercases are uppercased', () => {
    expect(splitVat('esa12345674', 'ES')).toEqual({ countryCode: 'ES', number: 'A12345674' });
    expect(splitVat('A12345674', 'es')).toEqual({ countryCode: 'ES', number: 'A12345674' });
  });

  test('no vat or no prefix gives an empty number', () => {
    expect(splitVat(null)).toEqual({ countryCode: '', number: '' });
    expect(splitVat('')).toEqual({ countryCode: '', number: '' });
    expect(splitVat('na')).toEqual({ countryCode: 'NA', number: '' });
    expect(splitVat('/', 'ES')).toEqual({ countryCode: 'ES', number: '' });
  });

  test('spaces, dots and hyphens are removed', () => {
    expect(splitVat('ES 12.345-678')).toEqual({ countryCode: 'ES', number: '12345678' });
  });
});

describe('foreign and identification flags', () => {
  test('a Spanish country with an ordinary VAT is not foreign', () => {
    expect(isForeignPartner(partner({ countryCode: ES, vat: 'ESA12345674' }))).toBe(false);
  });

  test('another country is foreign, and no country is not', () => {
    expect(isForeignPartner(partner({ countryCode: 'FR' }))).toBe(true);
    expect(isForeignPartner(partner())).toBe(false);
  });

  test('a Spanish record whose VAT starts with N or ESN is foreign', () => {
    expect(isForeignPartner(partner({ countryCode: ES, vat: 'N1234567A' }))).toBe(true);
    expect(isForeignPartner(partner({ countryCode: ES, vat: 'esn1234567A' }))).toBe(true);
    expect(isForeignPartner(partner({ countryCode: ES, vat: 'A12345674' }))).toBe(false);
  });

  test('any VAT or alternative document counts as identification', () => {
    expect(hasPartnerIdentification(partner({ vat: 'ESA12345674' }))).toBe(true);
    expect(hasPartnerIdentification(partner({ passport: 'X123' }))).toBe(true);
    expect(hasPartnerIdentification(partner({ foreignId: 'FID' }))).toBe(true);
    expect(hasPartnerIdentification(partner({ resCert: 'RES' }))).toBe(true);
    expect(hasPartnerIdentification(partner({ otherId: 'OTH' }))).toBe(true);
    expect(hasPartnerIdentification(partner())).toBe(false);
  });
});

describe('freelancer VAT formats', () => {
  test('DNI, NIE and E-documents are freelancers', () => {
    expect(isFreelancer(partner({ vat: 'ES47857909S' }))).toBe(true);
    expect(isFreelancer(partner({ vat: 'ESX1234567L' }))).toBe(true);
    expect(isFreelancer(partner({ vat: 'ES1234567A' }))).toBe(false);
    expect(isFreelancer(partner({ vat: 'ESE1234567A' }))).toBe(true);
  });

  test('CIF-like VATs are companies and no VAT is not a freelancer', () => {
    expect(isFreelancer(partner({ vat: 'ESA12345674' }))).toBe(false);
    expect(isFreelancer(partner({ vat: 'ESB83355065' }))).toBe(false);
    expect(isFreelancer(partner())).toBe(false);
  });
});

describe('is_company override (Odoo test_res_partner.py)', () => {
  test('ES company with a CIF-formatted VAT is a company', () => {
    expect(isCompanyForEsPartner({ vat: 'ESA12345674', countryCode: ES })).toBe(true);
  });

  test('ES individual with a DNI is not a company', () => {
    expect(isCompanyForEsPartner({ vat: 'ES47857909S', countryCode: ES })).toBe(false);
  });

  test('ES individual with a NIE is not a company', () => {
    expect(isCompanyForEsPartner({ vat: 'ESX1234567L', countryCode: ES })).toBe(false);
  });

  test('an ES partner without VAT is a company, a non-ES partner is not overridden', () => {
    expect(isCompanyForEsPartner({ vat: null, countryCode: ES })).toBe(true);
    expect(isCompanyForEsPartner({ vat: 'BE0477472701', countryCode: ES })).toBeNull();
    expect(isCompanyForEsPartner({ vat: 'ESA12345674', countryCode: BE })).toBe(true);
  });
});

describe('additional identifier type priority', () => {
  test('each document alone selects its type', () => {
    expect(additionalIdentifierType(partner({ passport: 'PASS' }))).toEqual({
      idType: '03',
      id: 'PASS',
    });
    expect(additionalIdentifierType(partner({ foreignId: 'FID' }))).toEqual({
      idType: '04',
      id: 'FID',
    });
    expect(additionalIdentifierType(partner({ resCert: 'RES' }))).toEqual({
      idType: '05',
      id: 'RES',
    });
    expect(additionalIdentifierType(partner({ otherId: 'OTH' }))).toEqual({
      idType: '06',
      id: 'OTH',
    });
  });

  test('the VAT is preferred to the foreign id and all four fall in order', () => {
    expect(additionalIdentifierType(partner({ vat: 'US-1', foreignId: 'FID' }))).toEqual({
      idType: '04',
      id: 'US-1',
    });
    expect(
      additionalIdentifierType(
        partner({ passport: 'PASS', foreignId: 'FID', resCert: 'RES', otherId: 'OTH' }),
      ),
    ).toEqual({ idType: '03', id: 'PASS' });
    expect(
      additionalIdentifierType(partner({ foreignId: 'FID', resCert: 'RES', otherId: 'OTH' })),
    ).toEqual({ idType: '04', id: 'FID' });
    expect(additionalIdentifierType(partner({ resCert: 'RES', otherId: 'OTH' }))).toEqual({
      idType: '05',
      id: 'RES',
    });
  });

  test('nothing set falls back to IDType 06 with NO_DISPONIBLE', () => {
    expect(additionalIdentifierType(partner())).toEqual({ idType: '06', id: 'NO_DISPONIBLE' });
  });
});

describe('edi partner info (SII / Veri*factu)', () => {
  test('ES partner with VAT exports the NIF without the ES prefix', () => {
    const info = ediPartnerInfo(partner({ countryCode: ES, vat: 'ESF35999705' }));
    expect(info).toEqual({ NIF: 'F35999705' });
  });

  test('the error_1117 context adds IDOtro IDType 07', () => {
    const info = ediPartnerInfo(partner({ countryCode: ES, vat: 'ESF35999705' }), {
      error1117: true,
    });
    expect(info.NIF).toBe('F35999705');
    expect(info.IDOtro).toEqual({ IDType: '07', ID: 'ESF35999705' });
  });

  test('EU partner with VAT gets IDType 02', () => {
    const info = ediPartnerInfo(partner({ countryCode: BE, vat: 'BE0477472701' }));
    expect(info).toEqual({ IDOtro: { IDType: '02', ID: 'BE0477472701' } });
  });

  test('EU partner without VAT is not 02, it falls through to 06', () => {
    const info = ediPartnerInfo(partner({ countryCode: BE }));
    expect(info.IDOtro).toEqual({ CodigoPais: BE, IDType: '06', ID: 'NO_DISPONIBLE' });
  });

  test('foreign partners export their country and document type', () => {
    expect(ediPartnerInfo(partner({ countryCode: US, passport: 'X1234567' }))).toEqual({
      IDOtro: { CodigoPais: US, IDType: '03', ID: 'X1234567' },
    });
    expect(ediPartnerInfo(partner({ countryCode: US, foreignId: 'FID-1' }))).toEqual({
      IDOtro: { CodigoPais: US, IDType: '04', ID: 'FID-1' },
    });
    expect(ediPartnerInfo(partner({ countryCode: US, resCert: 'RESCERT-1' }))).toEqual({
      IDOtro: { CodigoPais: US, IDType: '05', ID: 'RESCERT-1' },
    });
    expect(ediPartnerInfo(partner({ countryCode: US, otherId: 'OTHER-1' }))).toEqual({
      IDOtro: { CodigoPais: US, IDType: '06', ID: 'OTHER-1' },
    });
  });

  test('the VAT is the ID fallback for a non-EU partner', () => {
    expect(ediPartnerInfo(partner({ countryCode: US, vat: 'US-123456' }))).toEqual({
      IDOtro: { CodigoPais: US, IDType: '04', ID: 'US-123456' },
    });
  });

  test('no country and no VAT: IDType 06, NO_DISPONIBLE and no CodigoPais', () => {
    const info = ediPartnerInfo(partner());
    expect(info).toEqual({ IDOtro: { IDType: '06', ID: 'NO_DISPONIBLE' } });
    expect(info.IDOtro && 'CodigoPais' in info.IDOtro).toBe(false);
  });
});

describe('additional identifiers metadata', () => {
  test('the four ES identifiers are declared in sequence order', () => {
    expect(Object.keys(ES_ADDITIONAL_IDENTIFIERS)).toEqual([
      'ES_PASSPORT',
      'ES_FOREIGN_ID',
      'ES_RES_CERT',
      'ES_OTHER_ID',
    ]);
    expect(ES_ADDITIONAL_IDENTIFIERS.ES_PASSPORT).toEqual({
      sequence: 100,
      label: 'Passport',
      category: 'EN',
      countries: ['ES'],
    });
  });

  test('they are only offered for a Spanish company', () => {
    expect(esAdditionalIdentifiersForCompany(ES)).toBe(ES_ADDITIONAL_IDENTIFIERS);
    expect(esAdditionalIdentifiersForCompany('FR')).toEqual({});
    expect(esAdditionalIdentifiersForCompany(null)).toEqual({});
  });
});
