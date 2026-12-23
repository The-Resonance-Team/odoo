import { describe, expect, test } from 'bun:test';

import {
  CL_COUNTRY_CUSTOMS_CODES,
  CL_CURRENCY_CODES,
  CL_EXTRA_CURRENCIES,
  CL_REFERENCE_PARTNERS,
  CL_UOM_SII_CODES,
  countryCustomsCode,
  currencySiiCode,
  isValidRut,
  uomSiiCode,
} from '@odoo/addon-l10n-cl';

describe('UoM SII codes (data/uom_data.xml)', () => {
  test('the six coded units', () => {
    expect(CL_UOM_SII_CODES.map((row) => [row.xmlid, row.siiCode])).toEqual([
      ['uom.product_uom_unit', '10'],
      ['uom.product_uom_dozen', '11'],
      ['uom.product_uom_meter', '14'],
      ['uom.product_uom_foot', '13'],
      ['uom.product_uom_kgm', '6'],
      ['uom.product_uom_litre', '9'],
    ]);
    expect(uomSiiCode('uom.product_uom_kgm')).toBe('6');
    expect(uomSiiCode('uom.product_uom_hour')).toBeUndefined();
  });
});

describe('currency codes (data/res.currency.csv and res_currency_data.xml)', () => {
  test('the ISO currency mapping', () => {
    expect(CL_CURRENCY_CODES).toHaveLength(27);
    expect(currencySiiCode('base.CLP')).toEqual({
      xmlid: 'base.CLP',
      currencyCode: '200',
      shortName: 'PESO CL',
    });
    expect(currencySiiCode('base.USD')?.currencyCode).toBe('13');
    expect(currencySiiCode('base.EUR')?.shortName).toBe('EURO');
    expect(currencySiiCode('base.XXX')).toBeUndefined();
  });

  test('the UF, UTM and OTR currencies', () => {
    expect(CL_EXTRA_CURRENCIES.map((row) => row.xmlid)).toEqual(['UF', 'UTM', 'OTR']);
    expect(CL_EXTRA_CURRENCIES[0]?.rounding).toBe(0.01);
    expect(CL_EXTRA_CURRENCIES[0]?.shortName).toBe('Development Unit');
    expect(CL_EXTRA_CURRENCIES[1]?.unitLabel).toBe('Monthly Tax Unit');
    expect(CL_EXTRA_CURRENCIES[2]?.currencyCode).toBe('900');
    expect(CL_EXTRA_CURRENCIES[2]?.rounding).toBe(1);
  });
});

describe('country customs codes (data/res.country.csv)', () => {
  test('every country row and the Chile code', () => {
    expect(CL_COUNTRY_CUSTOMS_CODES).toHaveLength(167);
    expect(countryCustomsCode('base.cl')).toBe('997');
    expect(countryCustomsCode('base.us')).toBe('225');
    expect(countryCustomsCode('base.ar')).toBe('224');
    expect(countryCustomsCode('base.zz')).toBeUndefined();
  });
});

describe('reference partners (data/res_partner.xml)', () => {
  test('the three partners and their taxpayer types', () => {
    expect(CL_REFERENCE_PARTNERS.map((row) => [row.xmlid, row.taxpayerType, row.vat])).toEqual([
      ['par_cfa', '3', '66666666-6'],
      ['par_tgr', '1', '60805000-0'],
      ['par_sii', '1', '60803000-K'],
    ]);
    expect(CL_REFERENCE_PARTNERS.every((row) => row.countryXmlid === 'base.cl')).toBe(true);
    for (const partner of CL_REFERENCE_PARTNERS) {
      expect(isValidRut(partner.vat ?? '')).toBe(true);
    }
  });
});
