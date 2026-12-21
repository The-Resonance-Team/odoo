/**
 * account.tax UY extensions.
 * Source: addons/l10n_uy/models/account_tax.py:8-12.
 */

/** The `l10n_uy_tax_category` selection, used by DGI financial reports. */
export const UY_TAX_CATEGORIES = [{ value: 'vat', label: 'VAT' }] as const;

export type UyTaxCategory = (typeof UY_TAX_CATEGORIES)[number]['value'];
