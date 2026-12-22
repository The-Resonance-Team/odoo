import type { TgTaxGroupRow } from './types';

/**
 * account.tax.group rows of the Togo chart of accounts.
 *
 * Source: odoo-old/addons/l10n_tg/data/template/account.tax.group-tg.csv:2-3
 * and account.tax.group-tg_syscebnl.csv:2-3. The CSV sets only name and
 * name@fr; the group's country_id is computed from the company fiscal country
 * (account/models/account_tax.py:48-51), which the chart sets to base.tg.
 */

/** account.tax.group-tg.csv:2-3, in CSV order. */
export const TG_TAX_GROUPS: readonly TgTaxGroupRow[] = [
  { xmlid: 'tax_group_0', name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' } },
  { xmlid: 'tax_group_18', name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' } },
];

/** account.tax.group-tg_syscebnl.csv:2-3, in CSV order. */
export const TG_SYSCEBNL_TAX_GROUPS: readonly TgTaxGroupRow[] = [
  { xmlid: 'syscebnl_tax_group_0', name: { en_US: 'VAT 0%', fr_FR: 'T.V.A. 0%' } },
  { xmlid: 'syscebnl_tax_group_18', name: { en_US: 'VAT 18%', fr_FR: 'T.V.A. 18%' } },
];
