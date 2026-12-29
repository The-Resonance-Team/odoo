// Pure port of Odoo 20 pos_mrp's pos.order._get_pos_anglo_saxon_price_unit.
// Source: odoo-old/addons/pos_mrp/models/pos_order.py:10-21.
// The super() price unit of each component and the product UoMs are caller
// inputs; no recordset or ORM cache is involved.

import { explodeBom } from '@odoo/addon-mrp';
import { computePrice } from '@odoo/addon-uom';

import type { BomLineRef, BomRef } from '@odoo/addon-mrp';
import type { UnitOfMeasure } from '@odoo/addon-uom';

export interface KitAngloSaxonPriceInput {
  readonly productId: bigint;
  /** pos.order.line quantity the BoM is exploded with. */
  readonly quantity: number;
  /** decimal.precision('Product Unit'). */
  readonly uomDigits: number;
  /** The phantom BoM found for the product, or null. */
  readonly phantomBom: BomRef | null;
  readonly phantomBomsByProduct?: ReadonlyMap<bigint, BomRef>;
  readonly shouldSkipLine?: (line: BomLineRef, currentProductId: bigint) => boolean;
  /** super()._get_pos_anglo_saxon_price_unit(product, qty) for a component. */
  readonly resolveComponentPriceUnit: (productId: bigint, qty: number) => number;
  /** Each component product's uom_id. */
  readonly productUomByProductId: ReadonlyMap<bigint, UnitOfMeasure>;
}

/**
 * _get_pos_anglo_saxon_price_unit (pos_order.py:10-21): for a kit, the price
 * unit is each component's price converted from the product UoM to the BoM
 * line UoM, scaled by the component quantity per kit. Returns null when no
 * phantom BoM was found: Odoo then calls super.
 */
export function computeKitAngloSaxonPriceUnit(input: KitAngloSaxonPriceInput): number | null {
  if (input.phantomBom === null) return null;
  const explosion = explodeBom({
    bom: input.phantomBom,
    productId: input.productId,
    quantity: input.quantity,
    uomDigits: input.uomDigits,
    phantomBomsByProduct: input.phantomBomsByProduct,
    shouldSkipLine: input.shouldSkipLine,
  });
  let totalPriceUnit = 0;
  for (const component of explosion.lines) {
    const productUom = input.productUomByProductId.get(component.line.productId);
    if (productUom === undefined) {
      throw new Error(`missing unit of measure for product ${component.line.productId}`);
    }
    const priceUnit = computePrice(
      input.resolveComponentPriceUnit(component.line.productId, component.qty),
      productUom,
      component.line.uom,
    );
    totalPriceUnit +=
      priceUnit * computeQtyPerKit(component.qty, input.phantomBom.productQty, input.quantity);
  }
  return totalPriceUnit;
}

/**
 * qty_per_kit (pos_order.py:19): component quantity per one kit, divided by
 * the BoM batch size and by the ordered quantity (1 when it is zero).
 */
export function computeQtyPerKit(
  componentQty: number,
  bomProductQty: number,
  quantity: number,
): number {
  if (bomProductQty === 0) {
    throw new Error('division by zero: BoM product quantity is zero');
  }
  // Python's `quantity or 1`: zero is falsy, NaN is truthy.
  const divisor = quantity === 0 ? 1 : quantity;
  return componentQty / bomProductQty / divisor;
}
