// Pure ports of the remaining Odoo 20 mrp.bom and mrp.bom.line checks.
// Source: odoo-old/addons/mrp/models/mrp_bom.py.

import { compareProductUnit } from '@odoo/addon-uom';

export interface BatchSizeBom {
  readonly enableBatchSize: boolean;
  readonly batchSize: number;
}

/**
 * _check_valid_batch_size (mrp_bom.py:391-395): an enabled batch size must
 * compare greater than zero with the Product Unit precision
 * (uom.uom.compare).
 */
export function isValidBatchSize(bom: BatchSizeBom, productUnitDigits: number): boolean {
  return !(bom.enableBatchSize && compareProductUnit(bom.batchSize, 0, productUnitDigits) <= 0);
}

/** _qty_positive (mrp_bom.py:94-97): the produced quantity must be positive. */
export function isBomProductQtyValid(productQty: number): boolean {
  return productQty > 0;
}

/** _bom_qty_zero (mrp_bom.py:707-710): a BOM line quantity may be zero, not negative. */
export function isBomLineProductQtyValid(productQty: number): boolean {
  return productQty >= 0;
}

export interface KitOrderpointCheckInput {
  /** mrp.bom.type. */
  readonly type: string;
  /** mrp.bom.product_id. */
  readonly productId: bigint | null;
  /** mrp.bom.product_tmpl_id.product_variant_ids. */
  readonly variantProductIds: readonly bigint[];
  /** Products having at least one stock.warehouse.orderpoint. */
  readonly orderpointProductIds: readonly bigint[];
}

/**
 * check_kit_has_not_orderpoint (mrp_bom.py:384-389): a kit BOM is invalid for
 * a product with a reordering rule. Returns the conflicting product ids, or
 * null. The orderpoint search is the caller's.
 */
export function findKitOrderpointConflict(
  input: KitOrderpointCheckInput,
): readonly bigint[] | null {
  if (input.type !== 'phantom') return null;
  const productIds = input.productId !== null ? [input.productId] : input.variantProductIds;
  const conflicts = productIds.filter((id) => input.orderpointProductIds.includes(id));
  return conflicts.length > 0 ? conflicts : null;
}

/**
 * _check_bom_product_template_attribute_value_ids (mrp_bom.py:728-737): the
 * values selected on a BOM line must be possible for its BOM. Returns the
 * invalid value ids in selection order; grouping them per template name for
 * the error message is the caller's.
 */
export function findInvalidBomLineVariantValueIds(
  selectedValueIds: readonly bigint[],
  possibleValueIds: readonly bigint[],
): bigint[] {
  return selectedValueIds.filter((id) => !possibleValueIds.includes(id));
}
