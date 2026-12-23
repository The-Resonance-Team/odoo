/**
 * Chart-template payload of the addon.
 *
 * Source: odoo-old/addons/l10n_ar_withholding/models/account_chart_template.py:36-41.
 * The template loader that applies these values to records is data loading
 * and belongs to the ledger, not to this package; the mapping itself is pure.
 */

/**
 * The company defaults the AR base template sets, keyed by the Odoo field name.
 * `withholding_tax_base_account_id` points at the template's
 * `base_tax_account` xmlid.
 */
export const AR_WITHHOLDING_COMPANY_DEFAULTS = {
  withholding_tax_base_account_id: 'base_tax_account',
} as const;
