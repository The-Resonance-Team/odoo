// Pure ports of the delivery extensions of sale.order.
// Source: odoo-old/addons/delivery/models/sale_order.py (pinned
// 67611077d3ee):
//   _compute_is_service_products             :26-32
//   _compute_amount_total_without_delivery   :34-37
//   _compute_delivery_state                  :39-42
//   onchange_order_line                      :44-49
//   _compute_show_ship_button                :51-68
//   _get_update_prices_lines                 :70-74
//   _remove_delivery_line                    :76-100
//   action_open_delivery_wizard              :109-136
//   action_open_delivery_note_wizard         :138-155
//   _prepare_delivery_line_vals              :157-191
//   _compute_shipping_weight                 :197-200
//   _get_estimated_weight                    :202-214
// Writes, creates, translated texts and recordset searches stay in the caller.

/** One sale order line, with the fields the delivery extensions read. */
export interface DeliverySaleLine {
  readonly id: bigint;
  readonly productType?: string | null;
  readonly displayType?: string | false | null;
  readonly isDelivery?: boolean;
  readonly priceTotal: number;
  /** line.product_qty, already converted to the product UoM. */
  readonly productQty: number;
  readonly productUomQty: number;
  readonly productWeight?: number | null;
  readonly qtyDelivered?: number;
  readonly qtyDeliveredMethod?: string | null;
  readonly qtyInvoiced?: number;
  readonly priceUnit?: number;
  readonly productDisplayName?: string;
  readonly sequence?: number;
}

/** _compute_is_service_products (:26-32): every non-display line is a service; no line is vacuously true. */
export function computeIsAllService(lines: readonly DeliverySaleLine[]): boolean {
  return lines.filter((line) => !line.displayType).every((line) => line.productType === 'service');
}

/** _compute_amount_total_without_delivery (:34-37): the total minus the delivery lines' tax-included price. */
export function computeAmountTotalWithoutDelivery(input: {
  readonly amountTotal: number;
  readonly lines: readonly Pick<DeliverySaleLine, 'isDelivery' | 'priceTotal'>[];
}): number {
  const deliveryCost = input.lines.reduce(
    (total, line) => (line.isDelivery ? total + line.priceTotal : total),
    0,
  );
  return input.amountTotal - deliveryCost;
}

/** _compute_delivery_state (:39-42): at least one delivery line is set. */
export function computeDeliverySet(
  lines: readonly Pick<DeliverySaleLine, 'isDelivery'>[],
): boolean {
  return lines.some((line) => line.isDelivery);
}

/**
 * onchange_order_line (:44-49): when a delivery line exists the price must be
 * recomputed. Odoo only assigns True (the field keeps its value otherwise), so
 * an absent delivery line returns undefined.
 */
export function onchangeOrderLine(
  lines: readonly Pick<DeliverySaleLine, 'isDelivery'>[],
): true | undefined {
  return lines.some((line) => line.isDelivery) ? true : undefined;
}

/**
 * _compute_show_ship_button (:51-68): a confirmed order with a delivery line
 * and a consumable line delivered manually but not fully delivered.
 */
export function computeShowShipButton(input: {
  readonly state?: string | null;
  readonly deliverySet: boolean;
  readonly lines: readonly Pick<
    DeliverySaleLine,
    'productType' | 'qtyDelivered' | 'productUomQty' | 'qtyDeliveredMethod'
  >[];
}): boolean {
  return (
    input.state === 'sale' &&
    input.deliverySet &&
    input.lines.some(
      (line) =>
        line.productType === 'consu' &&
        (line.qtyDelivered ?? 0) < line.productUomQty &&
        line.qtyDeliveredMethod === 'manual',
    )
  );
}

/** _get_update_prices_lines (:70-74): delivery lines are excluded from pricelist recomputation. */
export function getUpdatePricesLines<T extends { readonly isDelivery?: boolean }>(
  lines: readonly T[],
): T[] {
  return lines.filter((line) => !line.isDelivery);
}

/** _remove_delivery_line (:76-100): what the plan deletes, or the invoiced error. */
export interface RemoveDeliveryLinePlan {
  readonly toDelete: readonly bigint[];
  /** Odoo's English UserError body when no delivery line can be deleted. */
  readonly error: string | null;
}

/**
 * _remove_delivery_line (:76-100): delete the un-invoiced delivery lines; if
 * delivery lines exist but all are invoiced, raise the listing error.
 */
export function planRemoveDeliveryLine(input: {
  readonly lines: readonly DeliverySaleLine[];
}): RemoveDeliveryLinePlan {
  const deliveryLines = input.lines.filter((line) => line.isDelivery);
  if (deliveryLines.length === 0) return { toDelete: [], error: null };
  const toDelete = deliveryLines.filter((line) => (line.qtyInvoiced ?? 0) === 0);
  if (toDelete.length === 0) {
    const listing = deliveryLines
      .map((line) => `- ${line.productDisplayName}: ${line.qtyInvoiced} x ${line.priceUnit}`)
      .join('\n');
    return {
      toDelete: [],
      error: `You can not update the shipping costs on an order where it was already invoiced!\n\nThe following delivery lines (product, invoiced quantity and price) have already been processed:\n\n${listing}`,
    };
  }
  return { toDelete: toDelete.map((line) => line.id), error: null };
}

/** The action returned by action_open_delivery_wizard (:109-136). */
export interface OpenDeliveryWizardAction {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly view_mode: 'form';
  readonly res_model: 'choose.delivery.carrier';
  readonly view_id: bigint;
  readonly views: readonly (readonly [bigint, 'form'])[];
  readonly target: 'new';
  readonly context: {
    readonly default_order_id: bigint;
    readonly default_carrier_id: bigint | null;
    readonly default_total_weight: number;
  };
}

/**
 * action_open_delivery_wizard (:109-136): on a recompute the order carrier is
 * kept as-is; otherwise the partner's active delivery method, then its
 * commercial partner's, is kept only when available_carriers returns it.
 * The view id and the order fields are the caller's.
 */
export function planOpenDeliveryWizard(input: {
  readonly carrierRecompute?: boolean;
  readonly carrierId?: bigint | null;
  readonly shippingPartnerCarrierId?: bigint | null;
  readonly shippingPartnerCarrierActive?: boolean;
  readonly commercialPartnerCarrierId?: bigint | null;
  readonly commercialPartnerCarrierActive?: boolean;
  /** The ids of available_carriers(partner_shipping_id, order). */
  readonly availableCarrierIds: readonly bigint[];
  readonly orderId: bigint;
  readonly shippingWeight: number;
  readonly viewId: bigint;
}): OpenDeliveryWizardAction {
  let carrierId: bigint | null = null;
  if (input.carrierRecompute) {
    carrierId = input.carrierId ?? null;
  } else {
    if (input.shippingPartnerCarrierId != null && input.shippingPartnerCarrierActive !== false) {
      carrierId = input.shippingPartnerCarrierId;
    } else if (
      input.commercialPartnerCarrierId != null &&
      input.commercialPartnerCarrierActive !== false
    ) {
      carrierId = input.commercialPartnerCarrierId;
    }
    if (carrierId != null && !input.availableCarrierIds.includes(carrierId)) carrierId = null;
  }
  return {
    name: input.carrierRecompute ? 'Update shipping cost' : 'Add a delivery method',
    type: 'ir.actions.act_window',
    view_mode: 'form',
    res_model: 'choose.delivery.carrier',
    view_id: input.viewId,
    views: [[input.viewId, 'form']],
    target: 'new',
    context: {
      default_order_id: input.orderId,
      default_carrier_id: carrierId,
      default_total_weight: input.shippingWeight,
    },
  };
}

export interface DeliveryNoteWizardAction {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'delivery.note.wizard';
  readonly view_mode: 'form';
  readonly target: 'new';
  readonly context: {
    readonly default_dm_id: bigint | null;
    readonly default_so_id: bigint;
    readonly default_note_line_ids: readonly { readonly sol_id: bigint }[];
  };
}

/**
 * action_open_delivery_note_wizard (:138-155): one note line create command per
 * consumable order line.
 */
export function planOpenDeliveryNoteWizard(input: {
  readonly carrierId?: bigint | null;
  readonly orderId: bigint;
  readonly orderName: string;
  readonly lines: readonly Pick<DeliverySaleLine, 'id' | 'productType'>[];
}): DeliveryNoteWizardAction {
  return {
    name: `Ship Order ${input.orderName}`,
    type: 'ir.actions.act_window',
    res_model: 'delivery.note.wizard',
    view_mode: 'form',
    target: 'new',
    context: {
      default_dm_id: input.carrierId ?? null,
      default_so_id: input.orderId,
      default_note_line_ids: input.lines
        .filter((line) => line.productType === 'consu')
        .map((line) => ({ sol_id: line.id })),
    },
  };
}
