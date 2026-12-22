import type { KmTaxGroup } from './types';

/**
 * `account.tax.group` rows of l10n_km's chart templates.
 *
 * Provenance: l10n_km/data/template/account.tax.group-km.csv:2-7 and
 * account.tax.group-km_syscebnl.csv:2-7. `name` is the en_US source and
 * `name@fr` the generic fr locale translation (chart_template.py:1522-1537).
 */

/** The six VAT groups of the `km` chart (account.tax.group-km.csv:2-7). */
export const KM_TAX_GROUPS: readonly KmTaxGroup[] = [
  { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr: 'T.V.A. 0%' } },
  { xmlid: 'tax_group_3', name: { en_US: 'VAT 3%', fr: 'T.V.A. 3%' } },
  { xmlid: 'tax_group_5', name: { en_US: 'VAT 5%', fr: 'T.V.A. 5%' } },
  { xmlid: 'tax_group_7_5', name: { en_US: 'VAT 7.5%', fr: 'T.V.A. 7.5%' } },
  { xmlid: 'tax_group_10', name: { en_US: 'VAT 10%', fr: 'T.V.A. 10%' } },
  { xmlid: 'tax_group_25', name: { en_US: 'VAT 25%', fr: 'T.V.A. 25%' } },
];

/** The six VAT groups of the `km_syscebnl` chart (account.tax.group-km_syscebnl.csv:2-7). */
export const KM_SYSCEBNL_TAX_GROUPS: readonly KmTaxGroup[] = [
  { xmlid: 'syscebnl_tax_group_0', name: { en_US: 'VAT 0%', fr: 'T.V.A. 0%' } },
  { xmlid: 'syscebnl_tax_group_3', name: { en_US: 'VAT 3%', fr: 'T.V.A. 3%' } },
  { xmlid: 'syscebnl_tax_group_5', name: { en_US: 'VAT 5%', fr: 'T.V.A. 5%' } },
  { xmlid: 'syscebnl_tax_group_7_5', name: { en_US: 'VAT 7.5%', fr: 'T.V.A. 7.5%' } },
  { xmlid: 'syscebnl_tax_group_10', name: { en_US: 'VAT 10%', fr: 'T.V.A. 10%' } },
  { xmlid: 'syscebnl_tax_group_25', name: { en_US: 'VAT 25%', fr: 'T.V.A. 25%' } },
];
