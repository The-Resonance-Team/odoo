// Pure ports of Odoo 20 account.move / account.move.line bridges in mrp_account.
// Source: odoo-old/addons/mrp_account/models/account_move.py.
// WIP-entry copies and window actions stay in the caller.

import { explodeBom } from '@odoo/addon-mrp';
import { computeQuantity } from '@odoo/addon-uom';

import type { BomLineRef, BomRef } from '@odoo/addon-mrp';
import type { UnitOfMeasure } from '@odoo/addon-uom';

/** _compute_wip_production_count (account_move.py:23-26). */
export function computeWipProductionCount(wipProductionIds: readonly bigint[]): number {
  return wipProductionIds.length;
}

export interface InvoicedQtyExpansionInput {
  /** super()._get_invoiced_qty_per_product(). */
  readonly invoicedQtyByProduct: ReadonlyMap<bigint, number>;
  /** mrp.bom._bom_find(invoiced products, company, bom_type='phantom'). */
  readonly phantomBomsByProduct: ReadonlyMap<bigint, BomRef>;
  /** product.uom_id. */
  readonly productUomByProductId: ReadonlyMap<bigint, UnitOfMeasure>;
  /** decimal.precision('Product Unit'). */
  readonly uomDigits: number;
  /** Phantom BoMs of nested kits, for mrp.bom.explode. */
  readonly phantomBomsForExplode?: ReadonlyMap<bigint, BomRef>;
  /** mrp.bom.line._skip_bom_line. */
  readonly shouldSkipLine?: (line: BomLineRef, currentProductId: bigint) => boolean;
}

/**
 * _get_invoiced_qty_per_product (account_move.py:51-67): a kit invoice line
 * is replaced by its exploded components. The quantity is converted to the
 * kit BoM UoM without rounding, scaled by the BoM batch size and exploded;
 * each component quantity is then rounded at the Product Unit precision.
 */
export function expandInvoicedQtyPerProduct(
  input: InvoicedQtyExpansionInput,
): ReadonlyMap<bigint, number> {
  const quantities = new Map<bigint, number>();
  for (const [productId, qty] of input.invoicedQtyByProduct) {
    const bom = input.phantomBomsByProduct.get(productId);
    if (bom === undefined) {
      quantities.set(productId, (quantities.get(productId) ?? 0) + qty);
      continue;
    }
    const productUom = input.productUomByProductId.get(productId);
    if (productUom === undefined) {
      throw new Error('missing UoM for invoiced product ' + productId);
    }
    if (bom.productQty === 0) throw new Error('division by zero: BoM batch size is zero');
    const invoicedQty = computeQuantity(productUom, qty, bom.uom, { round: false });
    const explosion = explodeBom({
      bom,
      productId,
      quantity: invoicedQty / bom.productQty,
      uomDigits: input.uomDigits,
      phantomBomsByProduct: input.phantomBomsForExplode,
      shouldSkipLine: input.shouldSkipLine,
    });
    for (const exploded of explosion.lines) {
      const componentUom = input.productUomByProductId.get(exploded.line.productId);
      if (componentUom === undefined) {
        throw new Error('missing UoM for component ' + exploded.line.productId);
      }
      const componentQty = computeQuantity(exploded.line.uom, exploded.qty, componentUom, {
        digits: input.uomDigits,
      });
      quantities.set(
        exploded.line.productId,
        (quantities.get(exploded.line.productId) ?? 0) + componentQty,
      );
    }
  }
  return quantities;
}
