import type { MlFiscalPositionBundleRow } from './types';

/**
 * `account.fiscal.position` rows of l10n_ml
 * `data/template/account.fiscal.position-ml.csv` (2 rows).
 *
 * `auto_apply` and `vat_required` are Odoo booleans written as `1` or an
 * empty cell; `sequence` is the CSV integer. The National position applies to
 * Mali (`base.ml`); the International one has no country and no country group.
 */
export const ML_FISCAL_POSITIONS: readonly MlFiscalPositionBundleRow[] = [
  {
    xmlid: 'fiscal_position_template_1',
    sequence: 1,
    name: { en_US: 'National' },
    autoApply: true,
    vatRequired: false,
    countryRef: 'base.ml',
    countryGroupRef: null,
  },
  {
    xmlid: 'fiscal_position_template_2',
    sequence: 3,
    name: { en_US: 'International' },
    autoApply: true,
    vatRequired: false,
    countryRef: null,
    countryGroupRef: null,
  },
];

/**
 * `account.fiscal.position` rows of l10n_ml
 * `data/template/account.fiscal.position-ml_syscebnl.csv` (2 rows), for the
 * association chart: the same National/International positions with
 * `syscebnl_` ids.
 */
export const ML_SYSCEBNL_FISCAL_POSITIONS: readonly MlFiscalPositionBundleRow[] = [
  {
    xmlid: 'syscebnl_fiscal_position_template_1',
    sequence: 1,
    name: { en_US: 'National' },
    autoApply: true,
    vatRequired: false,
    countryRef: 'base.ml',
    countryGroupRef: null,
  },
  {
    xmlid: 'syscebnl_fiscal_position_template_2',
    sequence: 3,
    name: { en_US: 'International' },
    autoApply: true,
    vatRequired: false,
    countryRef: null,
    countryGroupRef: null,
  },
];
