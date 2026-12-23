import { describe, expect, test } from 'bun:test';

import {
  CO_ADDITIONAL_IDENTIFIERS_METADATA,
  CO_DIAN_CODES,
  CO_FOREIGN_ID_DIAN_CODE,
  CO_FOREIGN_VAT_DIAN_CODE,
  CO_NIT_DIAN_CODE,
  coAllAdditionalIdentifiersMetadata,
  coDianCodeForIdentifier,
  coDianId,
  coPortalAdditionalIdentifiersWhitelist,
  type CoIdentifierMetadata,
} from '@odoo/addon-l10n-co';

describe('coDianId (l10n_co res_partner.py:33-50)', () => {
  test('no preferred identifier means no DIAN id', () => {
    expect(coDianId(null)).toBeNull();
    expect(coDianId(undefined)).toBeNull();
  });

  test('every mapped key returns its DIAN code, whatever the metadata', () => {
    // res_partner.py:41: CO_DIAN_CODES wins before the fallback.
    for (const [key, code] of Object.entries(CO_DIAN_CODES)) {
      expect(coDianId({ key, value: 'X-1', category: 'TIN', countries: ['CO'] })).toEqual({
        code,
        value: 'X-1',
      });
    }
    expect(CO_DIAN_CODES['PASSPORT']).toBe('41');
    expect(CO_DIAN_CODES['CO_CC']).toBe('13');
  });

  test('an unmapped non-TIN category is a foreign identification document', () => {
    // res_partner.py:43-44.
    expect(coDianCodeForIdentifier({ key: 'OTHER', value: '1', category: 'CN' })).toBe(
      CO_FOREIGN_ID_DIAN_CODE,
    );
    expect(coDianCodeForIdentifier({ key: 'OTHER', value: '1' })).toBe(CO_FOREIGN_ID_DIAN_CODE);
    expect(CO_FOREIGN_ID_DIAN_CODE).toBe('42');
  });

  test('an unmapped TIN category from Colombia is a NIT', () => {
    // res_partner.py:45-46.
    for (const category of ['TIN', 'VAT', 'GST']) {
      expect(
        coDianCodeForIdentifier({ key: 'OTHER', value: '1', category, countries: ['CO'] }),
      ).toBe(CO_NIT_DIAN_CODE);
    }
    expect(
      coDianCodeForIdentifier({
        key: 'OTHER',
        value: '1',
        category: 'TIN',
        countries: ['VE', 'CO'],
      }),
    ).toBe('31');
    expect(CO_NIT_DIAN_CODE).toBe('31');
  });

  test('an unmapped TIN category from another country is a foreign VAT', () => {
    // res_partner.py:47-48.
    expect(
      coDianCodeForIdentifier({ key: 'OTHER', value: '1', category: 'TIN', countries: ['VE'] }),
    ).toBe(CO_FOREIGN_VAT_DIAN_CODE);
    expect(coDianCodeForIdentifier({ key: 'OTHER', value: '1', category: 'VAT' })).toBe('50');
    expect(CO_FOREIGN_VAT_DIAN_CODE).toBe('50');
  });
});

describe('CO additional identifiers (l10n_co tools/partner_identifiers.py:22-71)', () => {
  test('all eight identifiers are CO citizen numbers', () => {
    expect(Object.keys(CO_ADDITIONAL_IDENTIFIERS_METADATA).sort()).toEqual([
      'CO_CC',
      'CO_CE',
      'CO_NIUP',
      'CO_PEP',
      'CO_PPT',
      'CO_RC',
      'CO_TE',
      'CO_TI',
    ]);
    for (const metadata of Object.values(CO_ADDITIONAL_IDENTIFIERS_METADATA)) {
      expect(metadata.category).toBe('CN');
      expect(metadata.countries).toEqual(['CO']);
    }
    expect(CO_ADDITIONAL_IDENTIFIERS_METADATA['CO_CC']).toEqual({
      label: 'Cédula de ciudadanía',
      help: 'Colombian citizenship ID card (Cédula de ciudadanía).',
      category: 'CN',
      countries: ['CO'],
    });
  });

  test('CO metadata replaces base entries with the same key', () => {
    // res_partner.py:52-54: {**super(), **CO_ADDITIONAL_IDENTIFIERS_METADATA}.
    const base: Record<string, CoIdentifierMetadata> = {
      CO_CC: { label: 'base', help: 'base', category: 'TIN', countries: ['XX'] },
      OTHER: { label: 'other', help: 'other', category: 'TIN', countries: ['XX'] },
    };
    const merged = coAllAdditionalIdentifiersMetadata(base);
    expect(merged['CO_CC']).toEqual(CO_ADDITIONAL_IDENTIFIERS_METADATA['CO_CC']);
    expect(merged['OTHER']).toEqual(base['OTHER']);
    expect(Object.keys(merged).length).toBe(9);
  });
});

describe('coPortalAdditionalIdentifiersWhitelist (res_partner.py:56-63)', () => {
  test('no company leaves the base whitelist unchanged', () => {
    const base = new Set(['CO_NIT']);
    expect(coPortalAdditionalIdentifiersWhitelist({ base })).toEqual(base);
    expect(coPortalAdditionalIdentifiersWhitelist({ base, countryCode: 'CO' })).toEqual(base);
  });

  test('a CO company whitelists PASSPORT and, for a CO country, CO_CC and CO_CE', () => {
    expect(
      coPortalAdditionalIdentifiersWhitelist({
        base: ['BASE'],
        companyFiscalCountryCode: 'CO',
        countryCode: 'CO',
      }),
    ).toEqual(new Set(['BASE', 'PASSPORT', 'CO_CC', 'CO_CE']));
    expect(
      coPortalAdditionalIdentifiersWhitelist({
        base: ['BASE'],
        companyFiscalCountryCode: 'CO',
        countryCode: 'VE',
      }),
    ).toEqual(new Set(['BASE', 'PASSPORT']));
  });

  test('another fiscal country adds nothing', () => {
    expect(
      coPortalAdditionalIdentifiersWhitelist({
        base: ['BASE'],
        companyFiscalCountryCode: 'VE',
        countryCode: 'CO',
      }),
    ).toEqual(new Set(['BASE']));
  });

  test('the base iterable is not mutated', () => {
    const base = new Set(['BASE']);
    coPortalAdditionalIdentifiersWhitelist({
      base,
      companyFiscalCountryCode: 'CO',
      countryCode: 'CO',
    });
    expect(base).toEqual(new Set(['BASE']));
  });
});
