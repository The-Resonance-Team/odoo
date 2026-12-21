import { describe, expect, test } from 'bun:test';

import {
  CZ_TAX_OFFICES,
  TAX_OFFICE_GROUP_BY_CONTEXT,
  TAX_OFFICE_NAME_SEARCH_FIELDS,
  TAX_OFFICE_ORDER,
  TAX_OFFICE_WORKPLACE_CODE_UNIQUE_MESSAGE,
  duplicateTaxOfficeWorkplaceCodes,
  sortedTaxOffices,
  taxOfficeByWorkplaceCode,
  taxOfficeNameSearchMatches,
  taxOfficesByRegion,
  type CzTaxOfficeBundleRow,
} from '@odoo/addon-l10n-cz';

// Values transcribed from odoo-old/addons/l10n_cz/models/l10n_cz_tax_office.py
// and data/l10n_cz.tax_office.csv (Odoo 20 @ 67611077d3ee).
const office = (workplaceCode: number, name: string, region: string): CzTaxOfficeBundleRow => ({
  xmlid: `synthetic_${workplaceCode}`,
  workplaceCode,
  code: 451,
  name,
  region,
});

describe('tax office registry', () => {
  test('the model metadata constants', () => {
    expect(TAX_OFFICE_ORDER).toBe('workplace_code ASC');
    expect(TAX_OFFICE_NAME_SEARCH_FIELDS).toEqual(['workplace_code', 'name']);
    expect(TAX_OFFICE_WORKPLACE_CODE_UNIQUE_MESSAGE).toBe(
      'The territorial workplace code must be unique',
    );
    expect(TAX_OFFICE_GROUP_BY_CONTEXT).toEqual({ group_by: 'region' });
  });

  test('_order sorts by workplace code', () => {
    const sorted = sortedTaxOffices();
    expect(sorted).toHaveLength(214);
    expect(sorted[0]?.workplaceCode).toBe(2001);
    expect(sorted.at(-1)?.workplaceCode).toBe(3312);
    for (let i = 1; i < sorted.length; i += 1) {
      expect(sorted[i - 1]!.workplaceCode).toBeLessThan(sorted[i]!.workplaceCode);
    }
    const synthetic = sortedTaxOffices([
      office(2100, 'b', 'X'),
      office(2001, 'a', 'X'),
      office(2050, 'c', 'X'),
    ]);
    expect(synthetic.map((row) => row.workplaceCode)).toEqual([2001, 2050, 2100]);
  });

  test('lookup by workplace code', () => {
    expect(taxOfficeByWorkplaceCode(2100)?.name).toBe('Tax Office for the Central Bohemian Region');
    expect(taxOfficeByWorkplaceCode(2001)?.region).toBe('Prague');
    expect(taxOfficeByWorkplaceCode(9999)).toBeNull();
  });

  test('the unique constraint holds for the shipped data and catches duplicates', () => {
    expect(duplicateTaxOfficeWorkplaceCodes()).toEqual([]);
    expect(
      duplicateTaxOfficeWorkplaceCodes([
        office(1, 'a', 'X'),
        office(2, 'b', 'X'),
        office(1, 'c', 'X'),
        office(1, 'd', 'X'),
        office(2, 'e', 'X'),
      ]),
    ).toEqual([1, 2]);
  });

  test('_rec_names_search is an ilike OR on workplace code and name', () => {
    const prague1 = taxOfficeByWorkplaceCode(2001)!;
    expect(taxOfficeNameSearchMatches(prague1, '2001')).toBe(true);
    expect(taxOfficeNameSearchMatches(prague1, '200')).toBe(true);
    expect(taxOfficeNameSearchMatches(prague1, 'prague')).toBe(true);
    expect(taxOfficeNameSearchMatches(prague1, 'Prague 1')).toBe(true);
    expect(taxOfficeNameSearchMatches(prague1, 'brno')).toBe(false);
    // An empty term matches everything, like ilike '%%'.
    expect(taxOfficeNameSearchMatches(prague1, '')).toBe(true);
  });

  test('the By region grouping returns that region in _order', () => {
    const prague = taxOfficesByRegion('Prague');
    expect(prague).toHaveLength(12);
    for (const row of prague) expect(row.region).toBe('Prague');
    expect(prague[0]?.workplaceCode).toBe(2001);
    expect(taxOfficesByRegion('Nowhere')).toEqual([]);
  });

  test('every row is reachable by its workplace code', () => {
    for (const row of CZ_TAX_OFFICES) {
      expect(taxOfficeByWorkplaceCode(row.workplaceCode)?.xmlid).toBe(row.xmlid);
    }
  });
});
