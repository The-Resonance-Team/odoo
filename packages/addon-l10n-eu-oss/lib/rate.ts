/**
 * Odoo prints OSS tax amounts with Python's `str(float)` in tax names, tax
 * group xmlids, descriptions and the tax map key. For the one-decimal rates of
 * EU_TAX_MAP that is the shortest repr with at least one decimal:
 * 20 -> "20.0", 5.5 -> "5.5", 0 -> "0.0".
 *
 * Odoo 20 source: odoo-old/addons/l10n_eu_oss/models/res_company.py:110,
 * :117, :123, :139 (f-strings over the float `tax_amount`).
 *
 * Only the values representable in the Odoo map are covered: very large or
 * very small floats would need Python's exponent form.
 */
export function formatTaxRate(rate: number): string {
  return Number.isInteger(rate) ? rate.toFixed(1) : String(rate);
}
