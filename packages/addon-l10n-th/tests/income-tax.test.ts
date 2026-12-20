import { describe, expect, test } from 'bun:test';

import {
  TH_INCOME_TAX_TYPES,
  thIncomeTaxTypeAfterDependencyChange,
  thIncomeTaxTypeOthersAfterChange,
} from '../index';

describe('TH withholding income tax type', () => {
  test('the selection is the Odoo 40-series list', () => {
    expect(TH_INCOME_TAX_TYPES).toHaveLength(16);
    expect(TH_INCOME_TAX_TYPES[0]).toEqual(['service', '40 (2) - Services']);
    expect(TH_INCOME_TAX_TYPES).toContainEqual(['interest', '40 (4) a - Interest']);
    expect(TH_INCOME_TAX_TYPES).toContainEqual(['hire_of_work', '40 (8) - Hire of Work']);
    expect(TH_INCOME_TAX_TYPES[15]).toEqual(['na', 'Not Applicable']);
  });

  test('the type is reset when the tax is not a Thai purchase withholding tax', () => {
    const base = {
      isWithholdingTax: true,
      typeTaxUse: 'purchase',
      countryCode: 'TH',
      incomeTaxType: 'service',
    };
    expect(thIncomeTaxTypeAfterDependencyChange(base)).toBe('service');
    expect(thIncomeTaxTypeAfterDependencyChange({ ...base, isWithholdingTax: false })).toBeNull();
    expect(thIncomeTaxTypeAfterDependencyChange({ ...base, typeTaxUse: 'sale' })).toBeNull();
    expect(thIncomeTaxTypeAfterDependencyChange({ ...base, countryCode: 'VN' })).toBeNull();
  });

  test('the free-text other type is cleared unless the type is others', () => {
    expect(
      thIncomeTaxTypeOthersAfterChange({ incomeTaxType: 'others', incomeTaxTypeOthers: 'X' }),
    ).toBe('X');
    expect(
      thIncomeTaxTypeOthersAfterChange({ incomeTaxType: 'service', incomeTaxTypeOthers: 'X' }),
    ).toBeNull();
  });
});
