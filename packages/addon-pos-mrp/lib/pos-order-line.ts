// Pure port of Odoo 20 pos_mrp's pos.order.line._get_stock_moves_to_consider.
// Source: odoo-old/addons/pos_mrp/models/pos_order_line.py:9-18.
// Recordsets stay with the caller: stock moves, the phantom BoM find and the
// exploded BoM lines are plain values.

import { explodeBom } from '@odoo/addon-mrp';

import type { BomLineRef, BomRef } from '@odoo/addon-mrp';

/** The stock.move fields the filter reads. */
export interface PosStockMove {
  readonly productId: bigint;
  /** stock.move.bom_line_id; null when empty. */
  readonly bomLineId: bigint | null;
}

/** A BoM line's attribute values, as boms_done carries them. */
export interface KitBomLineView {
  readonly id: bigint;
  /** mrp.bom.line.bom_product_template_attribute_value_ids. */
  readonly attributeValueIds: readonly bigint[];
}

export interface StockMovesToConsiderInput {
  readonly stockMoves: readonly PosStockMove[];
  readonly productId: bigint;
  /** product.product_template_variant_value_ids. */
  readonly variantValueIds: readonly bigint[];
  /** product.bom_ids is non-empty. */
  readonly productHasBoms: boolean;
  /**
   * mrp.bom._bom_find(product, company_id=stock_moves.company_id,
   * bom_type='phantom').get(product); null when none was found.
   */
  readonly phantomBom: BomRef | null;
  /**
   * The lines of every BoM the explosion can visit (the root BoM and every
   * phantom), keyed by BoM id, in BoM line order.
   */
  readonly bomLinesByBomId: ReadonlyMap<bigint, readonly KitBomLineView[]>;
  /** pos.order.line.qty, passed to explode unchanged. */
  readonly quantity: number;
  /** decimal.precision('Product Unit'). */
  readonly uomDigits: number;
  readonly phantomBomsByProduct?: ReadonlyMap<bigint, BomRef>;
  readonly shouldSkipLine?: (line: BomLineRef, currentProductId: bigint) => boolean;
}

/**
 * _get_stock_moves_to_consider (pos_order_line.py:9-18): without a phantom BoM
 * the product's own moves are considered. With one, the BoM is exploded and
 * only moves of its components, on BoM lines that apply to the sold variant,
 * are kept. The _bom_find search and the stock move recordset are the caller's.
 */
export function selectStockMovesToConsider(input: StockMovesToConsiderInput): PosStockMove[] {
  if (input.phantomBom === null) {
    // super() in pos_stock: stock_moves.filtered(product_id == product.id).
    return input.stockMoves.filter((move) => move.productId === input.productId);
  }
  const explosion = explodeBom({
    bom: input.phantomBom,
    productId: input.productId,
    quantity: input.quantity,
    uomDigits: input.uomDigits,
    phantomBomsByProduct: input.phantomBomsByProduct,
    shouldSkipLine: input.shouldSkipLine,
  });
  const bomLineIds = selectKitBomLineIds(
    explosion.boms.map((bom) => input.bomLinesByBomId.get(bom.bomId) ?? []),
    input.variantValueIds,
  );
  const productIds = selectKitComponentProductIds(
    input.productHasBoms,
    explosion.lines.map((line) => line.line.productId),
    input.productId,
  );
  return input.stockMoves.filter(
    (move) =>
      productIds.includes(move.productId) &&
      move.bomLineId !== null &&
      bomLineIds.includes(move.bomLineId),
  );
}

/**
 * The bom_line_ids comprehension (pos_order_line.py:16): a line applies when
 * all of its attribute values are values of the sold variant (set.issubset).
 * A line without attribute values applies to every variant.
 */
export function selectKitBomLineIds(
  boms: readonly (readonly KitBomLineView[])[],
  variantValueIds: readonly bigint[],
): bigint[] {
  const selected: bigint[] = [];
  for (const lines of boms) {
    for (const line of lines) {
      if (line.attributeValueIds.every((id) => variantValueIds.includes(id))) {
        selected.push(line.id);
      }
    }
  }
  return selected;
}

/**
 * ml_product_to_consider (pos_order_line.py:17): the component products when
 * the product has BoMs and the explosion produced components; the product
 * itself otherwise (an empty list is falsy in Python).
 */
export function selectKitComponentProductIds(
  productHasBoms: boolean,
  componentProductIds: readonly bigint[],
  productId: bigint,
): bigint[] {
  if (productHasBoms && componentProductIds.length > 0) return [...componentProductIds];
  return [productId];
}
