import type { TdFiscalPosition } from './types';

/**
 * account.fiscal.position rows of
 * l10n_td/data/template/account.fiscal.position-td.csv (lines 2-3).
 * `vat_required` is empty in both rows, so it is false.
 */
export const TD_FISCAL_POSITIONS: readonly TdFiscalPosition[] = [
  {
    xmlid: 'fiscal_position_template_1',
    sequence: 1,
    name: { en_US: 'National' },
    autoApply: true,
    vatRequired: false,
    countryRef: 'base.td',
  },
  {
    xmlid: 'fiscal_position_template_2',
    sequence: 3,
    name: { en_US: 'International' },
    autoApply: true,
    vatRequired: false,
    countryRef: null,
  },
];

/**
 * account.fiscal.position rows of
 * l10n_td/data/template/account.fiscal.position-td_syscebnl.csv (lines 2-3).
 */
export const TD_SYSCEBNL_FISCAL_POSITIONS: readonly TdFiscalPosition[] = [
  {
    xmlid: 'syscebnl_fiscal_position_template_1',
    sequence: 1,
    name: { en_US: 'National' },
    autoApply: true,
    vatRequired: false,
    countryRef: 'base.td',
  },
  {
    xmlid: 'syscebnl_fiscal_position_template_2',
    sequence: 3,
    name: { en_US: 'International' },
    autoApply: true,
    vatRequired: false,
    countryRef: null,
  },
];
