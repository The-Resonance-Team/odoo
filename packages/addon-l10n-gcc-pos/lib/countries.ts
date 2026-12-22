/**
 * The Gulf Cooperation Council country codes the POS receipt recognizes.
 *
 * Odoo 20 duplicates the same six-code list in Python
 * (`l10n_gcc_pos/receipt/pos_order_receipt.py:11`) and JavaScript
 * (`l10n_gcc_pos/static/src/app/models/pos_order.js:6`). At the pinned commit
 * these are exactly the members of the `base.gulf_cooperation_council`
 * country group (`odoo/addons/base/data/res_country_data.xml:1763-1767`:
 * SA, AE, BH, OM, QA, KW), but the POS code never reads that group: it
 * hardcodes the list, so a country later added to the group would not count
 * here, and `l10n_gcc_invoice`'s group-based check could disagree with it.
 */
export const GCC_COUNTRY_CODES = ['SA', 'AE', 'BH', 'OM', 'QA', 'KW'] as const;

/** One of the six country codes `GCC_COUNTRY_CODES` lists. */
export type GccCountryCode = (typeof GCC_COUNTRY_CODES)[number];

/**
 * Mirror of the `isGccCountry` getter
 * (`l10n_gcc_pos/static/src/app/models/pos_order.js:5-7`) and the Python
 * `country_id.code in [...]` check
 * (`l10n_gcc_pos/receipt/pos_order_receipt.py:11`).
 *
 * A missing country is falsy on both sides: an empty recordset's `.code` is
 * `False` in Python and optional chaining yields `undefined` in JS, so
 * `null` and `undefined` return false. Matching is case-sensitive, like
 * Odoo country codes.
 */
export function isGccCountry(countryCode: string | null | undefined): boolean {
  return countryCode != null && (GCC_COUNTRY_CODES as readonly string[]).includes(countryCode);
}
