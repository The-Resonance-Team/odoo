import { describe, expect, test } from 'bun:test';

import {
  RO_TAXES,
  roFiscalPosition,
  roMapTaxes,
  roTax,
  roTaxGroup,
  roTaxRate,
  roTaxTagNames,
} from '@odoo/addon-l10n-ro';

describe('RO tax bundle queries', () => {
  test('lookup by xmlid', () => {
    expect(roTax('tvac_21')?.amount).toBe('21.0');
    expect(roTax('missing')).toBeUndefined();
    expect(roTaxGroup('tax_group_tva_21')?.name).toEqual({ en_US: 'VAT 21%', ro_RO: 'TVA 21%' });
    expect(roTaxGroup('missing')).toBeUndefined();
    expect(roFiscalPosition('fiscal_position_template_1')?.autoApply).toBe(true);
    expect(roFiscalPosition('missing')).toBeUndefined();
  });

  test('the rate is the Odoo amount, 0.0 when absent', () => {
    const tax = roTax('tvac_21');
    if (!tax) throw new Error('missing tvac_21');
    expect(roTaxRate(tax)).toBe(21);
    expect(roTaxRate({ ...tax, amount: null })).toBe(0);
  });

  test('tag names are distinct in repartition order', () => {
    const tax = roTax('tvac_00');
    if (!tax) throw new Error('missing tvac_00');
    expect(roTaxTagNames(tax)).toEqual(['14 - TAX BASE']);
    const multi = roTax('tvatip11');
    if (!multi) throw new Error('missing tvatip11');
    expect(roTaxTagNames(multi)).toEqual([
      '12_2 - TAX BASE',
      '26_2 - TAX BASE',
      '12_2 - VAT',
      '26_2 - VAT',
    ]);
  });
});

describe('RO fiscal-position tax mapping (map_tax)', () => {
  test('without a position the taxes come back unchanged', () => {
    expect(roMapTaxes(null)).toEqual(RO_TAXES.map((tax) => tax.xmlid));
    const duplicated = RO_TAXES.slice(0, 2);
    expect(roMapTaxes(null, [...duplicated, ...duplicated])).toEqual(
      [...duplicated, ...duplicated].map((tax) => tax.xmlid),
    );
  });

  test('a position keeps taxes that list it and drops the others', () => {
    expect(roMapTaxes('fiscal_position_template_1')).toHaveLength(31);
    expect(roMapTaxes('fiscal_position_template_2')).toHaveLength(7);
    expect(roMapTaxes('fiscal_position_template_3')).toHaveLength(14);
    expect(roMapTaxes('fiscal_position_template_2')).toContain('tvati');
    expect(roMapTaxes('fiscal_position_template_2')).not.toContain('tvac_21');
    expect(roMapTaxes('fiscal_position_template_1')).toContain('tvac_21');
  });

  test('a tax with no position maps to itself; duplicates collapse', () => {
    const tax = roTax('tvac_21');
    if (!tax) throw new Error('missing tvac_21');
    const unrestricted = { ...tax, fiscalPositionXmlids: [] };
    expect(roMapTaxes('fiscal_position_template_2', [unrestricted, unrestricted])).toEqual([
      'tvac_21',
    ]);
  });

  test('an unknown position is rejected', () => {
    expect(() => roMapTaxes('missing')).toThrow('unknown fiscal position: missing');
  });
});
