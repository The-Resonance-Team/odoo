// Pure ports of the stock_delivery product.template variant computes.
// Source: odoo-old/addons/stock_delivery/models/product_template.py (pinned
// 67611077d3ee), lines cited per function.
// The fields and their inverse writes stay with the caller.

/**
 * `_compute_variant_hs_code` (:22-27): the template HS code mirrors its single
 * variant, and is unset with several variants.
 */
export function computeVariantHsCode(
  variantCount: number,
  variantHsCode: string | null,
): string | null {
  return variantCount === 1 ? variantHsCode : null;
}

/**
 * `_compute_country_of_origin` (:32-37): the same for the origin country.
 */
export function computeVariantCountryOfOrigin(
  variantCount: number,
  variantCountryId: bigint | null,
): bigint | null {
  return variantCount === 1 ? variantCountryId : null;
}
