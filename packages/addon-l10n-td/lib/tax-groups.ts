import type { TdTaxGroup } from './types';

/**
 * account.tax.group rows of l10n_td/data/template/account.tax.group-td.csv
 * (lines 2-4). The CSV sets no country_id, so no country is recorded here.
 */
export const TD_TAX_GROUPS: readonly TdTaxGroup[] = [
  { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' } },
  { xmlid: 'tax_group_9', name: { en_US: 'VAT 9%', fr_FR: 'T.V.A. 9%' } },
  { xmlid: 'tax_group_18', name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' } },
];

/**
 * account.tax.group rows of
 * l10n_td/data/template/account.tax.group-td_syscebnl.csv (lines 2-4).
 */
export const TD_SYSCEBNL_TAX_GROUPS: readonly TdTaxGroup[] = [
  {
    xmlid: 'syscebnl_tax_group_0',
    name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' },
  },
  {
    xmlid: 'syscebnl_tax_group_9',
    name: { en_US: 'VAT 9%', fr_FR: 'T.V.A. 9%' },
  },
  {
    xmlid: 'syscebnl_tax_group_18',
    name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' },
  },
];
