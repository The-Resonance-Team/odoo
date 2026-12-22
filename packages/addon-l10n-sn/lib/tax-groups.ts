import type { SnTaxGroupBundleRow } from './tax-types';

/**
 * Tax groups of the Senegal company chart, from
 * l10n_sn/data/template/account.tax.group-sn.csv:2-4.
 *
 * The csv has three columns (`id`, `name`, `name@fr`); Odoo prefixes the xmlid
 * with the chart template code at load time (chart_template.py:1131-1140), so
 * the database xmlid is `sn_<xmlid>`.
 */
export const SN_TAX_GROUPS: readonly SnTaxGroupBundleRow[] = [
  { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' } },
  { xmlid: 'tax_group_10', name: { en_US: 'VAT 10%', fr_FR: 'T.V.A. 10%' } },
  { xmlid: 'tax_group_18', name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' } },
];

/**
 * Tax groups of the Senegal association chart, from
 * l10n_sn/data/template/account.tax.group-sn_syscebnl.csv:2-4.
 * The database xmlid is `sn_syscebnl_<xmlid>`.
 */
export const SN_SYSCEBNL_TAX_GROUPS: readonly SnTaxGroupBundleRow[] = [
  { xmlid: 'syscebnl_tax_group_0', name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' } },
  { xmlid: 'syscebnl_tax_group_10', name: { en_US: 'VAT 10%', fr_FR: 'T.V.A. 10%' } },
  { xmlid: 'syscebnl_tax_group_18', name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' } },
];
