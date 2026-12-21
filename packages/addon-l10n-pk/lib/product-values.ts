/**
 * The product record shape the tax-computation preparation reads.
 *
 * Odoo distinguishes `product.template` from `product.product` by `_name`
 * and reads `_fields` for the fields a record has; `variant` stands for
 * `product_variant_id` (empty in Odoo when the template has no variant).
 */
export interface PkProductLike {
  readonly model: 'product.template' | 'product.product';
  readonly fields: ReadonlySet<string>;
  readonly variant: PkProductLike | null;
}

/**
 * `account.tax._eval_taxes_computation_prepare_product_values`
 * (l10n_pk/models/account_tax.py:12-21).
 *
 * When a caller passes a product.template but the tax formula references
 * fields only a variant has (the default product values name fields absent
 * from the template's `_fields`), Odoo swaps in `product_variant_id`, or keeps
 * the template when there is no variant. Any other product passes through.
 * Returns the product the computation should use.
 */
export function pkTaxProduct(
  defaultProductValues: ReadonlySet<string>,
  product: PkProductLike | null,
): PkProductLike | null {
  if (product && product.model === 'product.template') {
    const hasVariantOnlyField = [...defaultProductValues].some(
      (field) => !product.fields.has(field),
    );
    if (hasVariantOnlyField) return product.variant ?? product;
  }
  return product;
}
