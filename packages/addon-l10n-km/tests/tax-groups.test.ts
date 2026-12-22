import { describe, expect, test } from 'bun:test';

import { KM_SYSCEBNL_TAX_GROUPS, KM_TAX_GROUPS } from '@odoo/addon-l10n-km';

describe('tax groups (account.tax.group-km*.csv)', () => {
  test('pins the km groups with their fr translation', () => {
    expect(KM_TAX_GROUPS).toEqual([
      { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr: 'T.V.A. 0%' } },
      { xmlid: 'tax_group_3', name: { en_US: 'VAT 3%', fr: 'T.V.A. 3%' } },
      { xmlid: 'tax_group_5', name: { en_US: 'VAT 5%', fr: 'T.V.A. 5%' } },
      { xmlid: 'tax_group_7_5', name: { en_US: 'VAT 7.5%', fr: 'T.V.A. 7.5%' } },
      { xmlid: 'tax_group_10', name: { en_US: 'VAT 10%', fr: 'T.V.A. 10%' } },
      { xmlid: 'tax_group_25', name: { en_US: 'VAT 25%', fr: 'T.V.A. 25%' } },
    ]);
  });

  test('pins the km_syscebnl groups', () => {
    expect(KM_SYSCEBNL_TAX_GROUPS).toEqual([
      { xmlid: 'syscebnl_tax_group_0', name: { en_US: 'VAT 0%', fr: 'T.V.A. 0%' } },
      { xmlid: 'syscebnl_tax_group_3', name: { en_US: 'VAT 3%', fr: 'T.V.A. 3%' } },
      { xmlid: 'syscebnl_tax_group_5', name: { en_US: 'VAT 5%', fr: 'T.V.A. 5%' } },
      { xmlid: 'syscebnl_tax_group_7_5', name: { en_US: 'VAT 7.5%', fr: 'T.V.A. 7.5%' } },
      { xmlid: 'syscebnl_tax_group_10', name: { en_US: 'VAT 10%', fr: 'T.V.A. 10%' } },
      { xmlid: 'syscebnl_tax_group_25', name: { en_US: 'VAT 25%', fr: 'T.V.A. 25%' } },
    ]);
  });

  test('group xmlids are unique in each chart', () => {
    for (const groups of [KM_TAX_GROUPS, KM_SYSCEBNL_TAX_GROUPS]) {
      expect(new Set(groups.map((group) => group.xmlid)).size).toBe(groups.length);
    }
  });
});
