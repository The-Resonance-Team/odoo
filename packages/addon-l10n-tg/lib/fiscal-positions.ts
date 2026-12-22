import type { TgFiscalPositionRow } from './types';

/**
 * account.fiscal.position rows of the Togo chart of accounts.
 *
 * Source: odoo-old/addons/l10n_tg/data/template/account.fiscal.position-tg.csv:2-3
 * and account.fiscal.position-tg_syscebnl.csv:2-3. Empty CSV cells keep the Odoo
 * field defaults: vat_required False (account/models/partner.py:60), country and
 * country group unset. `auto_apply` is the CSV boolean "1".
 */

/** account.fiscal.position-tg.csv:2-3, in CSV order. */
export const TG_FISCAL_POSITIONS: readonly TgFiscalPositionRow[] = [
  {
    xmlid: 'fiscal_position_template_1',
    sequence: 1,
    name: 'National',
    autoApply: true,
    vatRequired: false,
    countryXmlid: 'base.tg',
    countryGroupXmlid: null,
  },
  {
    xmlid: 'fiscal_position_template_2',
    sequence: 3,
    name: 'International',
    autoApply: true,
    vatRequired: false,
    countryXmlid: null,
    countryGroupXmlid: null,
  },
];

/** account.fiscal.position-tg_syscebnl.csv:2-3, in CSV order. */
export const TG_SYSCEBNL_FISCAL_POSITIONS: readonly TgFiscalPositionRow[] = [
  {
    xmlid: 'syscebnl_fiscal_position_template_1',
    sequence: 1,
    name: 'National',
    autoApply: true,
    vatRequired: false,
    countryXmlid: 'base.tg',
    countryGroupXmlid: null,
  },
  {
    xmlid: 'syscebnl_fiscal_position_template_2',
    sequence: 3,
    name: 'International',
    autoApply: true,
    vatRequired: false,
    countryXmlid: null,
    countryGroupXmlid: null,
  },
];
