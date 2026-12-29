/**
 * A sale-order line as seen by the POS-sale delivery bridge.
 *
 * Mirrors the Odoo fields read by pos_sale_delivery: `is_delivery` flags the
 * carrier line and `price_unit` is the value adjusted when a POS downpayment
 * leaves an unpaid residual.
 */
export type PosSaleDeliveryLine = {
  id: number;
  isDelivery: boolean;
  priceUnit: number;
};

/**
 * Minimal sale-order shape needed to reconcile a delivery line with the unpaid
 * residual of a POS-linked order.
 *
 * `amountUnpaid` and `hasPosOrderLines` come from the pos_sale link; when
 * either is missing/falsy the Odoo bridge leaves delivery pricing untouched.
 */
export type PosSaleDeliveryOrder = {
  amountUntaxed: number;
  amountUnpaid: number;
  hasPosOrderLines: boolean;
  lines: PosSaleDeliveryLine[];
};

export type DeliveryPriceAdjustment = {
  lineId: number;
  priceUnit: number;
};

/**
 * Compute the delivery-line price adjustment for a POS-linked sale order.
 *
 * Port of `sale.order._compute_amount_total` in Odoo addon
 * `pos_sale_delivery`: when the order is linked to POS lines and carries an
 * unpaid residual, the single delivery line's unit price is shifted so the
 * order total reconciles to `amount_unpaid`:
 *
 *   price_unit = amount_unpaid - (amount_untaxed - line.price_unit)
 *
 * Odoo skips the adjustment when there is no unpaid residual, no POS link, or
 * when more than one delivery line is present (ambiguous). Returns `null` when
 * no adjustment applies, otherwise the adjusted line id and new price.
 */
export function adjustDeliveryLinePriceForPosUnpaid(
  order: PosSaleDeliveryOrder,
): DeliveryPriceAdjustment | null {
  if (!order.amountUnpaid || !order.hasPosOrderLines) {
    return null;
  }

  const deliveryLines = order.lines.filter((line) => line.isDelivery);
  if (deliveryLines.length !== 1) {
    return null;
  }

  const [deliveryLine] = deliveryLines;
  if (!deliveryLine) {
    return null;
  }

  return {
    lineId: deliveryLine.id,
    priceUnit: order.amountUnpaid - (order.amountUntaxed - deliveryLine.priceUnit),
  };
}

/**
 * Resolve the delivery carrier to carry onto an invoice created from a POS order.
 *
 * Port of `pos.order._prepare_invoice_vals` in Odoo addon
 * `pos_sale_delivery`: the originating sale order's carrier is copied to the
 * invoice (`delivery_carrier_id`). Returns `null` when no carrier is set.
 */
export function resolveInvoiceDeliveryCarrierId(
  saleOrderCarrierId: number | null | undefined,
): number | null {
  return saleOrderCarrierId ?? null;
}
