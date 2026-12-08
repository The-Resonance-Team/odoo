// Pure port of Odoo 20 mrp.bom._check_bom_lines.
// Source: odoo-old/addons/mrp/models/mrp_bom.py:196-215.
// Odoo raises ValidationError on the first failing check; the caller renders
// the message from the returned error.

import { floatCompare, isZeroProductUnit } from '@odoo/addon-uom';

export interface BomByproductCheck {
  readonly productId: bigint;
  readonly productTmplId: bigint;
  readonly costShare: number;
  readonly productQty: number;
  /**
   * mrp.bom.byproduct._skip_byproduct_line resolved per finished variant.
   * Omitted means the line applies to every variant.
   */
  readonly appliesToProductIds?: readonly bigint[];
}

export interface BomLinesCheckInput {
  /** mrp.bom.product_id, null when the BOM targets the template. */
  readonly productId: bigint | null;
  readonly productTmplId: bigint;
  /**
   * Union of bom_line_ids, operation_ids and byproduct_ids
   * bom_product_template_attribute_value_ids, in that order.
   */
  readonly applyVariantValueIds: readonly bigint[];
  /** product.template.attribute.value id -> its product_tmpl_id. */
  readonly variantValueTemplateIds: ReadonlyMap<bigint, bigint>;
  readonly byproducts: readonly BomByproductCheck[];
  /** product_tmpl_id.product_variant_ids. */
  readonly variantProductIds: readonly bigint[];
  /** 'Product Unit' decimal precision, for uom.uom.is_zero. */
  readonly productUnitDigits: number;
}

export type BomLinesError =
  | { readonly code: 'variant-specific-product' }
  | { readonly code: 'variant-value-template-mismatch'; readonly variantValueId: bigint }
  | { readonly code: 'byproduct-same-as-bom-product'; readonly byproductProductId: bigint }
  | { readonly code: 'byproduct-negative-cost-share'; readonly byproductProductId: bigint }
  | {
      readonly code: 'byproduct-cost-share-exceeds-100';
      readonly variantProductId: bigint;
      readonly totalCostShare: number;
    };

/**
 * _check_bom_lines (mrp_bom.py:196-215), for one BOM: variant values cannot
 * coexist with a variant-specific BOM, every applied value must belong to the
 * BOM template, a by-product cannot be the BOM product nor carry a negative
 * cost share, and no variant may total more than 100% cost share.
 */
export function checkBomLines(input: BomLinesCheckInput): BomLinesError | null {
  if (input.productId !== null && input.applyVariantValueIds.length > 0) {
    return { code: 'variant-specific-product' };
  }
  for (const variantValueId of input.applyVariantValueIds) {
    if (input.variantValueTemplateIds.get(variantValueId) !== input.productTmplId) {
      return { code: 'variant-value-template-mismatch', variantValueId };
    }
  }
  for (const byproduct of input.byproducts) {
    const sameProduct =
      input.productId !== null
        ? input.productId === byproduct.productId
        : input.productTmplId === byproduct.productTmplId;
    if (sameProduct) {
      return { code: 'byproduct-same-as-bom-product', byproductProductId: byproduct.productId };
    }
    if (byproduct.costShare < 0) {
      return { code: 'byproduct-negative-cost-share', byproductProductId: byproduct.productId };
    }
  }
  for (const variantProductId of input.variantProductIds) {
    let totalCostShare = 0;
    for (const byproduct of input.byproducts) {
      const applies =
        byproduct.appliesToProductIds === undefined ||
        byproduct.appliesToProductIds.includes(variantProductId);
      if (!applies) continue;
      if (isZeroProductUnit(byproduct.productQty, input.productUnitDigits)) continue;
      totalCostShare += byproduct.costShare;
    }
    if (floatCompare(totalCostShare, 100, { precisionDigits: 2 }) > 0) {
      return {
        code: 'byproduct-cost-share-exceeds-100',
        variantProductId,
        totalCostShare,
      };
    }
  }
  return null;
}
