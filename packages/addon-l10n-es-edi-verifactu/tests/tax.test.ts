import { describe, expect, test } from 'bun:test';

import {
  MAIN_TAX_TYPES,
  SUJETO_TAX_TYPES,
  applicabilityNameMap,
  applicabilityOrOther,
  baseLineFilter,
  taxDetailsGroupingFunction,
  totalGroupingFunction,
  verifactuRegimeCodeLabels,
} from '../index';
import type {
  TaxDetailsContext,
  VerifactuBaseLine,
  VerifactuTax,
  VerifactuTaxData,
} from '../index';

const tax = (overrides: Partial<VerifactuTax> = {}): VerifactuTax => ({
  id: 'tax1',
  amount: 21,
  l10nEsType: 'sujeto',
  l10nEsApplicability: '01',
  ...overrides,
});

const taxData = (
  overrides: Partial<VerifactuTax> = {},
  isReverseCharge = false,
): VerifactuTaxData => ({
  tax: tax(overrides),
  isReverseCharge,
});

const line = (...taxes: VerifactuTax[]): VerifactuBaseLine => ({ taxIds: taxes });

const context: TaxDetailsContext = {
  fallbackRegimeCode: '01',
  regimeCodeAeat: (sourceCode) => (sourceCode === '01' ? '01' : `AEAT-${sourceCode}`),
};

describe('baseLineFilter (account_tax.py:58-59)', () => {
  test('keeps a line with at least one non-ignore tax', () => {
    expect(baseLineFilter(line(tax({ l10nEsType: 'ignore' }), tax()))).toBe(true);
    expect(baseLineFilter(line(tax({ l10nEsType: 'ignore' })))).toBe(false);
    expect(baseLineFilter(line())).toBe(false);
  });
});

describe('totalGroupingFunction (account_tax.py:61-65)', () => {
  test('keeps existing, non reverse-charge, non -100%, non ignore/retencion taxes', () => {
    expect(totalGroupingFunction(line(), taxData())).toBe(true);
    expect(totalGroupingFunction(line(), null)).toBe(false);
    expect(totalGroupingFunction(line(), taxData({}, true))).toBe(false);
    expect(totalGroupingFunction(line(), taxData({ amount: -100 }))).toBe(false);
    expect(totalGroupingFunction(line(), taxData({ l10nEsType: 'ignore' }))).toBe(false);
    expect(totalGroupingFunction(line(), taxData({ l10nEsType: 'retencion' }))).toBe(false);
  });
});

describe('taxDetailsGroupingFunction (account_tax.py:67-84)', () => {
  test('nothing for a filtered-out tax data', () => {
    expect(taxDetailsGroupingFunction(line(), null, context)).toBeNull();
    expect(
      taxDetailsGroupingFunction(line(), taxData({ l10nEsType: 'retencion' }), context),
    ).toBeNull();
  });

  test('the key carries the rate, type and AEAT regime code', () => {
    expect(taxDetailsGroupingFunction(line(), taxData(), context)).toEqual({
      amount: 21,
      recargoTaxes: [],
      l10nEsBienInversion: undefined,
      l10nEsExemptReason: null,
      l10nEsType: 'sujeto',
      l10nEsApplicability: '01',
      claveRegimen: '01',
    });
  });

  test('the applicability falls back to 05', () => {
    expect(
      taxDetailsGroupingFunction(line(), taxData({ l10nEsApplicability: null }), context)
        ?.l10nEsApplicability,
    ).toBe('05');
  });

  test('recargo taxes are collected only for sujeto taxes', () => {
    const baseLine = line(tax({ id: 'main' }), tax({ id: 'recargo', l10nEsType: 'recargo' }));
    expect(
      taxDetailsGroupingFunction(baseLine, taxData({ id: 'main' }), context)?.recargoTaxes,
    ).toEqual(['recargo']);
    expect(
      taxDetailsGroupingFunction(baseLine, taxData({ id: 'exempt', l10nEsType: 'exento' }), context)
        ?.recargoTaxes,
    ).toEqual([]);
  });

  test('the exempt reason is kept only for exempt taxes', () => {
    expect(
      taxDetailsGroupingFunction(
        line(),
        taxData({ l10nEsType: 'exento', l10nEsExemptReason: 'E1' }),
        context,
      )?.l10nEsExemptReason,
    ).toBe('E1');
    expect(
      taxDetailsGroupingFunction(
        line(),
        taxData({ l10nEsType: 'sujeto', l10nEsExemptReason: 'E1' }),
        context,
      )?.l10nEsExemptReason,
    ).toBeNull();
  });

  test('the regime code is the tax own code or the company fallback', () => {
    expect(
      taxDetailsGroupingFunction(line(), taxData({ l10nEsRegimeCode: '03' }), context)
        ?.claveRegimen,
    ).toBe('AEAT-03');
    expect(taxDetailsGroupingFunction(line(), taxData(), context)?.claveRegimen).toBe('01');
    expect(
      taxDetailsGroupingFunction(line(), taxData(), { ...context, fallbackRegimeCode: '18' })
        ?.claveRegimen,
    ).toBe('AEAT-18');
  });
});

describe('applicability helpers (account_tax.py:8-50)', () => {
  test('unset applicability is Other', () => {
    expect(applicabilityOrOther(null)).toBe('05');
    expect(applicabilityOrOther('01')).toBe('01');
  });

  test('the name map has the four entries, 05 as Other', () => {
    expect(applicabilityNameMap({ '01': 'IVA', '02': 'IPSI', '03': 'IGIC', '05': 'Otro' })).toEqual(
      { '01': 'IVA', '02': 'IPSI', '03': 'IGIC', '05': 'Other' },
    );
  });

  test('the Veri*Factu-only regime labels', () => {
    expect(verifactuRegimeCodeLabels()).toEqual({
      '11_vf': '11 - Business premises lease',
      '18_iva': '18 - Equivalence surcharge',
      '19_iva': '19 - REAGYP',
      '20': '20 - Simplified regime',
    });
  });

  test('the tax type constants match l10n_es', () => {
    expect(SUJETO_TAX_TYPES).toEqual(['sujeto', 'sujeto_isp', 'sujeto_agricultura']);
    expect(MAIN_TAX_TYPES).toContain('no_deducible');
  });
});
