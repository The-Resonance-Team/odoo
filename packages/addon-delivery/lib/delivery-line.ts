// Pure ports of the delivery line values and shipping weight of sale.order.
// Source: odoo-old/addons/delivery/models/sale_order.py (pinned 67611077d3ee):
//   _prepare_delivery_line_vals :157-191
//   _compute_shipping_weight   :197-200
//   _get_estimated_weight      :202-214
// The sale line create and the order writes stay in the caller.

import { isCurrencyZero } from '@odoo/pkg-currency';

import type { DeliverySaleLine } from './sale-order';

export interface DeliveryLineVals {
  readonly order_id: bigint;
  readonly name: string;
  readonly price_unit: number;
  readonly product_uom_qty: 1;
  readonly product_id: bigint;
  readonly product_uom_id: bigint;
  readonly tax_ids: readonly [6, 0, readonly bigint[]];
  readonly is_delivery: true;
  readonly sequence?: number;
}

/**
 * _prepare_delivery_line_vals (:157-191): the sale line values for the carrier
 * product. The company tax filter is the caller's taxIds; a fiscal position
 * maps them through mapTaxIds. A free-over carrier with a zero price appends
 * "Free Shipping" to the name.
 */
export function prepareDeliveryLineVals(input: {
  readonly orderId: bigint;
  readonly carrierName: string;
  readonly carrierProduct: {
    readonly id: bigint;
    readonly uomId: bigint;
    readonly descriptionSale?: string | false | null;
  };
  readonly priceUnit: number;
  /** carrier.product_id.taxes_id after _filter_taxes_by_company. */
  readonly taxIds: readonly bigint[];
  readonly hasPartner: boolean;
  readonly hasFiscalPosition: boolean;
  readonly mapTaxIds?: (taxIds: readonly bigint[]) => readonly bigint[];
  readonly freeOver?: boolean;
  readonly currencyRounding: number;
  /** order.order_line[-1].sequence, when the order has lines. */
  readonly lastLineSequence?: number | null;
}): DeliveryLineVals {
  let name = input.carrierProduct.descriptionSale
    ? `${input.carrierName}: ${input.carrierProduct.descriptionSale}`
    : input.carrierName;
  if (input.freeOver && isCurrencyZero(input.priceUnit, input.currencyRounding)) {
    name = `${name}\nFree Shipping`;
  }
  const taxIds =
    input.hasPartner && input.hasFiscalPosition && input.mapTaxIds
      ? input.mapTaxIds(input.taxIds)
      : input.taxIds;
  return {
    order_id: input.orderId,
    name,
    price_unit: input.priceUnit,
    product_uom_qty: 1,
    product_id: input.carrierProduct.id,
    product_uom_id: input.carrierProduct.uomId,
    tax_ids: [6, 0, taxIds],
    is_delivery: true,
    ...(input.lastLineSequence != null ? { sequence: input.lastLineSequence + 1 } : {}),
  };
}

/**
 * _compute_shipping_weight (:197-200) and _get_estimated_weight (:202-214):
 * the weight of consumable, non-delivery, non-display lines with a positive
 * ordered quantity, using each line's converted product quantity.
 */
export function computeShippingWeight(
  lines: readonly Pick<
    DeliverySaleLine,
    'productType' | 'isDelivery' | 'displayType' | 'productUomQty' | 'productQty' | 'productWeight'
  >[],
): number {
  let weight = 0.0;
  for (const line of lines) {
    if (line.productType !== 'consu') continue;
    if (line.isDelivery || line.displayType || line.productUomQty <= 0) continue;
    weight += line.productQty * (line.productWeight ?? 0);
  }
  return weight;
}
