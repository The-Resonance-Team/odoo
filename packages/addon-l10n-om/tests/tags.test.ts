import { describe, expect, test } from 'bun:test';

import { OM_TAXES, omTaxTagNames } from '@odoo/addon-l10n-om';

describe('omTaxTagNames', () => {
  test('returns the 14 unique tag names, sorted', () => {
    expect(omTaxTagNames()).toEqual([
      '1a_B',
      '1a_T',
      '1b_B',
      '1c_B',
      '2b_B',
      '2b_T',
      '3a_B',
      '4a_B',
      '4a_T',
      '4b_B',
      '6a_B',
      '6a_T',
      '6b_B',
      '6b_T',
    ]);
  });

  test('deduplicates across taxes and repartition lines', () => {
    expect(omTaxTagNames()).toHaveLength(new Set(omTaxTagNames()).size);
    const entries = OM_TAXES.reduce(
      (n, tax) => n + tax.repartitionLines.reduce((m, line) => m + line.tagNames.length, 0),
      0,
    );
    expect(entries).toBe(48);
  });

  test('is empty for taxes without tags', () => {
    expect(omTaxTagNames([])).toEqual([]);
  });
});
