// _compute_product_uom_qty (odoo-old/addons/purchase/models/purchase_order_line.py:660-665)
// and _compute_price_unit_product_uom (:206-209).
//
// UoM arithmetic is addon-uom's computeQuantity / computePrice, not a new
// implementation. The units are resolved by the caller (records, factors and
// the 'Product Unit' precision are ORM state).

import { computePrice, computeQuantity } from '@odoo/addon-uom';

import type { UnitOfMeasure } from '@odoo/addon-uom';

export interface PurchaseLineProductUomQtyInput {
  /** line.product_qty. */
  readonly productQty: number;
  /** line.uom_id. */
  readonly uom: UnitOfMeasure | null;
  /** product_id.uom_id. */
  readonly productUom: UnitOfMeasure | null;
  /** decimal.precision('Product Unit'), required when a conversion rounds. */
  readonly precisionDigits: number;
}

/**
 * _compute_product_uom_qty: the quantity in the product's unit when the line
 * unit differs from it, else the line quantity unchanged.
 */
export function computePurchaseLineProductUomQty(input: PurchaseLineProductUomQtyInput): number {
  if (input.productUom && input.uom?.id !== input.productUom.id) {
    return computeQuantity(input.uom, input.productQty, input.productUom, {
      digits: input.precisionDigits,
    });
  }
  return input.productQty;
}

export interface PurchaseLinePriceUnitProductUomInput {
  readonly displayType?: string | false | null;
  readonly isDownpayment?: boolean;
  /** line.price_unit. */
  readonly priceUnit: number;
  /** line.uom_id. */
  readonly uom: UnitOfMeasure | null;
  /** product_id.uom_id. */
  readonly productUom: UnitOfMeasure | null;
}

/**
 * _compute_price_unit_product_uom: the unit price expressed in the product's
 * unit, or null (Odoo's False, stored as 0.0) for a display or downpayment
 * line. Like Odoo, an empty line unit throws and an empty product unit leaves
 * the price unchanged (addon-uom's computePrice).
 */
export function computePurchaseLinePriceUnitProductUom(
  input: PurchaseLinePriceUnitProductUomInput,
): number | null {
  if (input.displayType || input.isDownpayment) return null;
  return computePrice(input.priceUnit, input.uom, input.productUom);
}
