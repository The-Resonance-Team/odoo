/**
 * Company-country decision of l10n_ae_pos.
 *
 * Source: odoo-old/addons/l10n_ae_pos/static/src/overrides/models/pos_order.js
 * (Odoo 20 @ 67611077d3ee). The same predicate is also inlined in the receipt
 * generators, see ./receipt.ts.
 */

/** The Odoo country code of the United Arab Emirates (`base.ae`). */
export const AE_COUNTRY_CODE = 'AE';

/**
 * `PosOrder.isAECompany` (pos_order.js:5-7):
 * `this.company.country_id?.code === "AE"`.
 *
 * The optional chain means a company without a country (or without the
 * country relation loaded) is not AE. The comparison is exact and
 * case-sensitive: only the Odoo base code `"AE"` matches.
 */
export function isAeCompany(countryCode: string | null | undefined): boolean {
  return countryCode === AE_COUNTRY_CODE;
}
