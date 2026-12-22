import type { SnFiscalPositionBundleRow } from './tax-types';

/**
 * Fiscal positions of the Senegal company chart, from
 * l10n_sn/data/template/account.fiscal.position-sn.csv:2-3.
 *
 * `auto_apply` and `vat_required` are the csv's `1`/empty booleans. The
 * National position is restricted to Senegal; the International position has
 * no country, so it matches any delivery country. Odoo prefixes the xmlid with
 * the chart template code at load time (chart_template.py:1131-1140).
 */
export const SN_FISCAL_POSITIONS: readonly SnFiscalPositionBundleRow[] = [
  {
    xmlid: 'fiscal_position_template_1',
    sequence: 1,
    name: { en_US: 'National' },
    autoApply: true,
    vatRequired: false,
    countryXmlid: 'base.sn',
    countryGroupXmlid: null,
  },
  {
    xmlid: 'fiscal_position_template_2',
    sequence: 3,
    name: { en_US: 'International' },
    autoApply: true,
    vatRequired: false,
    countryXmlid: null,
    countryGroupXmlid: null,
  },
];

/**
 * Fiscal positions of the Senegal association chart, from
 * l10n_sn/data/template/account.fiscal.position-sn_syscebnl.csv:2-3.
 * Same values as the company chart with a `syscebnl_` xmlid prefix.
 */
export const SN_SYSCEBNL_FISCAL_POSITIONS: readonly SnFiscalPositionBundleRow[] = [
  {
    xmlid: 'syscebnl_fiscal_position_template_1',
    sequence: 1,
    name: { en_US: 'National' },
    autoApply: true,
    vatRequired: false,
    countryXmlid: 'base.sn',
    countryGroupXmlid: null,
  },
  {
    xmlid: 'syscebnl_fiscal_position_template_2',
    sequence: 3,
    name: { en_US: 'International' },
    autoApply: true,
    vatRequired: false,
    countryXmlid: null,
    countryGroupXmlid: null,
  },
];
