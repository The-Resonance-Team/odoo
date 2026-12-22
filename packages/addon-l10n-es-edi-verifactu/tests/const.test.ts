import { describe, expect, test } from 'bun:test';

import {
  VERIFACTU_REGIME_CODES_IGIC,
  VERIFACTU_REGIME_CODES_IVA,
  VERIFACTU_SHARED_CODES,
  availableRegimeCodes,
  validClaveRegimen,
} from '../index';

describe('ClaveRegimen catalogs (const.py:3-27)', () => {
  test('the IVA list is the shared codes plus the IVA-only ones', () => {
    expect(VERIFACTU_SHARED_CODES).toHaveLength(11);
    expect(VERIFACTU_REGIME_CODES_IVA).toEqual([
      ...VERIFACTU_SHARED_CODES,
      '11_vf',
      '17',
      '18_iva',
      '19_iva',
      '20',
    ]);
    expect(VERIFACTU_REGIME_CODES_IGIC).toEqual([
      ...VERIFACTU_SHARED_CODES,
      '11_vf',
      '17_igic_sale',
      '18_igic_sale',
      '19_igic_sale',
    ]);
  });

  test('validClaveRegimen strips the disambiguation suffixes', () => {
    const iva = validClaveRegimen('01');
    expect(iva.has('02')).toBe(true); // '02_sale'
    expect(iva.has('18')).toBe(true); // '18_iva'
    expect(iva.has('02_sale')).toBe(false);
    expect(iva.has('17_igic_sale')).toBe(false);
  });

  test('IGIC gets its own list; IPSI and unset fall back to IVA', () => {
    const igic = validClaveRegimen('03');
    expect(igic.has('17')).toBe(true); // '17_igic_sale' strips to '17'
    expect(igic.has('20')).toBe(false);
    expect(validClaveRegimen('02')).toEqual(validClaveRegimen('01'));
    expect(validClaveRegimen(null)).toEqual(validClaveRegimen('01'));
  });
});

describe('availableRegimeCodes (res_company.py:57-65)', () => {
  const fallbackCodes = ['shared'];

  test('a Veri*Factu company restricts sale taxes', () => {
    expect(
      availableRegimeCodes({
        use: 'sale',
        applicability: '01',
        verifactuRequired: true,
        fallbackCodes,
      }),
    ).toBe(VERIFACTU_REGIME_CODES_IVA);
    expect(
      availableRegimeCodes({
        use: 'sale',
        applicability: '03',
        verifactuRequired: true,
        fallbackCodes,
      }),
    ).toBe(VERIFACTU_REGIME_CODES_IGIC);
    expect(
      availableRegimeCodes({
        use: 'sale',
        applicability: '02',
        verifactuRequired: true,
        fallbackCodes,
      }),
    ).toBe(VERIFACTU_REGIME_CODES_IVA);
    expect(
      availableRegimeCodes({
        use: 'sale',
        applicability: null,
        verifactuRequired: true,
        fallbackCodes,
      }),
    ).toBe(VERIFACTU_REGIME_CODES_IVA);
  });

  test('purchase taxes and non-Verifactu companies keep the shared catalog', () => {
    expect(
      availableRegimeCodes({
        use: 'purchase',
        applicability: '01',
        verifactuRequired: true,
        fallbackCodes,
      }),
    ).toBe(fallbackCodes);
    expect(
      availableRegimeCodes({
        use: 'sale',
        applicability: '01',
        verifactuRequired: false,
        fallbackCodes,
      }),
    ).toBe(fallbackCodes);
  });
});
