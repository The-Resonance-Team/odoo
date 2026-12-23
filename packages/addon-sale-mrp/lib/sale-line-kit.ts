// Pure ports of the sale_mrp extension of sale.order.line quantities.
// Source: odoo-old/addons/sale_mrp/models/sale_order_line.py:30-48 and 70-84.
// The base sale_stock computes come from @odoo/addon-sale-stock.

import { computeQtyToDeliver } from '@odoo/addon-sale-stock';
import type { QtyToDeliverInput, QtyToDeliverResult } from '@odoo/addon-sale-stock';
import { computeQuantity } from '@odoo/addon-uom';
import type { UnitOfMeasure } from '@odoo/addon-uom';

export interface KitQtyToDeliverInput extends QtyToDeliverInput {
  readonly productId: bigint;
  /** line.product_id is set. */
  readonly hasProduct: boolean;
  /** The BoM types of line.move_ids.bom_line_id.bom_id (only for state sale). */
  readonly bomTypes: readonly string[];
  /** product.with_company(line.company_id).is_kits, for draft and sent lines. */
  readonly productIsKit: boolean;
  /** line.product_type. */
  readonly productType: string;
  /** line.product_id.get_components(). */
  readonly components: readonly bigint[];
}

/**
 * _compute_qty_to_deliver: the stock widget is hidden for kits (the forecast
 * does not support them), and shown for a draft consumable whose exploded
 * components are more than the product itself.
 */
export function computeKitQtyToDeliver(input: KitQtyToDeliverInput): QtyToDeliverResult {
  const base = computeQtyToDeliver(input);
  let productIsKit = false;
  if (input.state === 'sale') {
    productIsKit = input.bomTypes.includes('phantom');
  } else if ((input.state === 'draft' || input.state === 'sent') && input.hasProduct) {
    productIsKit = input.productIsKit;
  }
  if (productIsKit) return { ...base, displayQtyWidget: false };
  if (input.state === 'draft' && input.productType === 'consu') {
    const hasOtherComponents =
      input.components.length > 0 &&
      !(input.components.length === 1 && input.components[0] === input.productId);
    if (hasOtherComponents) return { ...base, displayQtyWidget: true };
  }
  return base;
}

export interface LineUomQtyInput {
  readonly newQty: number;
  /** stock_move.bom_line_id.product_qty, null without a BoM line. */
  readonly bomLineProductQty: number | null;
  /** line.product_uom_id. */
  readonly productUom: UnitOfMeasure;
  /** stock_move.uom_id. */
  readonly moveUom: UnitOfMeasure;
  readonly rounding: boolean;
  /** 'Product Unit' decimal precision. */
  readonly uomDigits: number;
}

/**
 * compute_uom_qty: a BoM line multiplies the quantity by its BoM quantity;
 * otherwise the quantity is converted from the line UoM to the move UoM with
 * the requested rounding.
 */
export function computeLineUomQty(input: LineUomQtyInput): number {
  if (input.bomLineProductQty !== null) return input.newQty * input.bomLineProductQty;
  return computeQuantity(input.productUom, input.newQty, input.moveUom, {
    round: input.rounding,
    digits: input.uomDigits,
  });
}
