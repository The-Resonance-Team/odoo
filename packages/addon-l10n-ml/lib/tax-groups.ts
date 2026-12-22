import type { MlTaxGroupBundleRow } from './types';

/**
 * `account.tax.group` rows of l10n_ml
 * `data/template/account.tax.group-ml.csv` (3 rows).
 *
 * The id prefix is the module's own (`tax_group_0`), not a country prefix.
 */
export const ML_TAX_GROUPS: readonly MlTaxGroupBundleRow[] = [
  { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' } },
  { xmlid: 'tax_group_5', name: { en_US: 'VAT 5%', fr_FR: 'T.V.A. 5%' } },
  { xmlid: 'tax_group_18', name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' } },
];

/**
 * `account.tax.group` rows of l10n_ml
 * `data/template/account.tax.group-ml_syscebnl.csv` (3 rows), for the
 * association chart. Same names as the company chart, `syscebnl_` ids.
 */
export const ML_SYSCEBNL_TAX_GROUPS: readonly MlTaxGroupBundleRow[] = [
  { xmlid: 'syscebnl_tax_group_0', name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' } },
  { xmlid: 'syscebnl_tax_group_5', name: { en_US: 'VAT 5%', fr_FR: 'T.V.A. 5%' } },
  { xmlid: 'syscebnl_tax_group_18', name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' } },
];
