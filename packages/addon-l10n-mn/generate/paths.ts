import { resolve } from 'node:path';

/**
 * Where the pinned Odoo 20 l10n_mn source lives when regenerating the bundle.
 * Override with ODOO_MN_DIR; the default is the usual sibling checkout.
 */
export const odooMnDir =
  process.env.ODOO_MN_DIR ?? resolve(import.meta.dir, '../../../..', 'odoo-old/addons/l10n_mn');
