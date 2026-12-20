import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_REGIME_CODE,
  ES_APPLICABILITY_SELECTION,
  ES_EXEMPT_REASON_SELECTION,
  ES_TAX_TYPE_DEFAULT,
  ES_TAX_TYPE_SELECTION,
  MAIN_TAX_TYPES,
  REGIME_CODES_BY_USE,
  REGIME_CODES_IGIC_SALE_EXTRA,
  REGIME_CODE_LABELS,
  SPECIAL_VAT_REGIME_CODES,
  SPECIAL_VAT_REGIME_SELECTION,
  SUJETO_TAX_TYPES,
  computeMoveRegimeCodes,
  regimeAvailableCodes,
  regimeCodeAeat,
  regimeCodeSelection,
  taxApplicability,
  validTaxRegimeCode,
} from '@odoo/addon-l10n-es';

describe('regime catalog', () => {
  test('the default catalog has the Odoo codes per use', () => {
    expect(REGIME_CODES_BY_USE.sale).toHaveLength(15);
    expect(REGIME_CODES_BY_USE.purchase).toHaveLength(10);
    expect(REGIME_CODES_BY_USE.sale[0]).toBe('01');
    expect(REGIME_CODES_BY_USE.purchase).toContain('13_purchase');
    expect(REGIME_CODES_BY_USE.sale).not.toContain('13_purchase');
  });

  test('IGIC sales drop OSS 17 and add the IGIC extras', () => {
    const igic = regimeAvailableCodes('sale', '03');
    expect(igic).not.toContain('17');
    expect(igic).toEqual(expect.arrayContaining([...REGIME_CODES_IGIC_SALE_EXTRA]));
    expect(igic).toHaveLength(REGIME_CODES_BY_USE.sale.length - 1 + 3);
  });

  test('other applicability, purchases and unknown uses keep the catalog', () => {
    expect(regimeAvailableCodes('sale', '01')).toEqual(REGIME_CODES_BY_USE.sale);
    expect(regimeAvailableCodes('purchase', '03')).toEqual(REGIME_CODES_BY_USE.purchase);
    expect(regimeAvailableCodes('other')).toEqual([]);
  });

  test('the special regime defaults are the Odoo codes', () => {
    expect(SPECIAL_VAT_REGIME_CODES).toEqual({
      cash_basis: '07',
      equivalence_surcharge: '18_iva',
      reagyp: '19_iva',
      simplified: '20',
    });
    expect(SPECIAL_VAT_REGIME_SELECTION.map(([code]) => code)).toEqual([
      'cash_basis',
      'equivalence_surcharge',
      'reagyp',
      'simplified',
    ]);
    expect(DEFAULT_REGIME_CODE).toBe('01');
  });

  test('the AEAT value strips only the first suffix', () => {
    expect(regimeCodeAeat('11_vf')).toBe('11');
    expect(regimeCodeAeat('17_igic_sale')).toBe('17');
    expect(regimeCodeAeat('01')).toBe('01');
    expect(regimeCodeAeat(false)).toBe(false);
    expect(regimeCodeAeat(null)).toBe(false);
  });

  test('the selection is sorted by label text, not by code', () => {
    const selection = regimeCodeSelection();
    expect(selection).toHaveLength(Object.keys(REGIME_CODE_LABELS).length);
    expect(selection[0]).toEqual(['01', '01 - General regime operation']);
    expect(selection.at(-1)).toEqual([
      '19_igic_sale',
      '19 - Exempt domestic operations (Art. 25, Law 19/1994)',
    ]);
    const exportIndex = selection.findIndex(([code]) => code === '02_sale');
    const reagypIndex = selection.findIndex(([code]) => code === '02_purchase');
    expect(exportIndex).toBeLessThan(reagypIndex);
  });
});

describe('tax classification', () => {
  test('the main and sujeto types are the Odoo sets', () => {
    expect([...MAIN_TAX_TYPES].sort()).toEqual([
      'exento',
      'no_deducible',
      'no_sujeto',
      'no_sujeto_loc',
      'sujeto',
      'sujeto_agricultura',
      'sujeto_isp',
    ]);
    expect(SUJETO_TAX_TYPES).toEqual(['sujeto', 'sujeto_isp', 'sujeto_agricultura']);
  });

  test('applicability comes from the first main tax only', () => {
    expect(
      taxApplicability([
        { type: 'retencion', applicability: '03' },
        { type: 'sujeto', applicability: '01' },
        { type: 'sujeto', applicability: '02' },
      ]),
    ).toBe('01');
    expect(taxApplicability([{ type: 'retencion', applicability: '03' }])).toBe(false);
    expect(taxApplicability([{ type: 'sujeto', applicability: null }])).toBe(false);
    expect(taxApplicability([])).toBe(false);
  });

  test('the field selections carry the Odoo values', () => {
    expect(ES_EXEMPT_REASON_SELECTION.map(([code]) => code)).toEqual([
      'E1',
      'E2',
      'E3',
      'E4',
      'E5',
      'E6',
    ]);
    expect(ES_TAX_TYPE_DEFAULT).toBe('sujeto');
    expect(ES_TAX_TYPE_SELECTION.map(([code]) => code)).toEqual([
      'exento',
      'sujeto',
      'sujeto_agricultura',
      'sujeto_isp',
      'no_sujeto',
      'no_sujeto_loc',
      'no_deducible',
      'retencion',
      'recargo',
      'dua',
      'ignore',
    ]);
    expect(ES_APPLICABILITY_SELECTION).toEqual([
      ['01', 'VAT'],
      ['02', 'IPSI'],
      ['03', 'IGIC'],
    ]);
  });

  test('an invalid current regime code on a tax is cleared', () => {
    expect(validTaxRegimeCode('01', ['01', '03'])).toBe('01');
    expect(validTaxRegimeCode('07', ['01', '03'])).toBe(false);
    expect(validTaxRegimeCode(false, ['01'])).toBe(false);
  });
});

describe('move regime-code compute', () => {
  test('a posted move with a code is left untouched', () => {
    expect(
      computeMoveRegimeCodes({
        state: 'posted',
        currentRegimeCode: '01',
        specialVatRegime: false,
        lineRegimeCodes: [['07']],
      }),
    ).toBeNull();
  });

  test('no lines: the default code and no additional code', () => {
    expect(
      computeMoveRegimeCodes({
        state: 'draft',
        currentRegimeCode: false,
        specialVatRegime: false,
        lineRegimeCodes: [],
      }),
    ).toEqual({ primary: '01', additional: false });
  });

  test('the priority order is 07, 05, 03/08 then the rest by code', () => {
    const primaryOf = (codes: readonly string[]) =>
      computeMoveRegimeCodes({
        state: 'draft',
        currentRegimeCode: false,
        specialVatRegime: false,
        lineRegimeCodes: [codes],
      })?.primary;
    expect(primaryOf(['11', '20'])).toBe('11');
    expect(primaryOf(['20', '08'])).toBe('08');
    expect(primaryOf(['08', '03'])).toBe('03');
    expect(primaryOf(['03', '05'])).toBe('05');
    expect(primaryOf(['05', '07'])).toBe('07');
  });

  test('a line without a code contributes the company default', () => {
    expect(
      computeMoveRegimeCodes({
        state: 'draft',
        currentRegimeCode: false,
        specialVatRegime: 'cash_basis',
        lineRegimeCodes: [['03'], []],
      }),
    ).toEqual({ primary: '07', additional: '03' });
  });

  test('the two highest distinct codes become primary and additional', () => {
    expect(
      computeMoveRegimeCodes({
        state: 'draft',
        currentRegimeCode: false,
        specialVatRegime: false,
        lineRegimeCodes: [
          ['01', '07'],
          ['07', '11'],
        ],
      }),
    ).toEqual({ primary: '07', additional: '01' });
  });

  test('null entries are ignored and an unknown special regime falls back to 01', () => {
    expect(
      computeMoveRegimeCodes({
        state: 'draft',
        currentRegimeCode: false,
        specialVatRegime: 'unknown',
        lineRegimeCodes: [[null, '03']],
      }),
    ).toEqual({ primary: '03', additional: false });
    expect(
      computeMoveRegimeCodes({
        state: 'draft',
        currentRegimeCode: false,
        specialVatRegime: 'unknown',
        lineRegimeCodes: [[null]],
      }),
    ).toEqual({ primary: '01', additional: false });
  });
});
