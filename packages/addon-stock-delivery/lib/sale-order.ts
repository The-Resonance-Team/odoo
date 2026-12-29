// Pure ports of the stock_delivery sale.order extensions.
// Source: odoo-old/addons/stock_delivery/models/sale_order.py (pinned
// 67611077d3ee), lines cited per function.
// Recordsets, the ORM writes and the sale line creation stay with the caller.

/** `_compute_show_ship_button` (:9-10): stock's smart button replaces delivery's. */
export function computeShowShipButton(): false {
  return false;
}

export interface PendingDeliveryPicking {
  readonly pickingId: bigint;
  readonly state: string;
  /** Any move of the picking has an origin_returned_move_id. */
  readonly hasOriginReturnedMove: boolean;
}

/**
 * `set_delivery_line` (:12-22): on a confirmed order, the carrier is set on the
 * pickings that are neither done nor cancelled and are not returns.
 */
export function planSetDeliveryLineCarrier(input: {
  readonly orderState: string;
  readonly pickings: readonly PendingDeliveryPicking[];
  readonly carrierId: bigint;
}): { readonly pickingIds: readonly bigint[]; readonly carrierId: bigint } | null {
  if (input.orderState !== 'sale') return null;
  return {
    pickingIds: input.pickings
      .filter(
        (picking) =>
          picking.state !== 'done' && picking.state !== 'cancel' && !picking.hasOriginReturnedMove,
      )
      .map((picking) => picking.pickingId),
    carrierId: input.carrierId,
  };
}

export interface DeliveryLineValues {
  readonly price_unit: number;
  readonly name: string;
}

/**
 * `_create_delivery_line` (:24-41): a real-cost carrier creates the delivery
  line at price zero, with the estimated cost in its name. The base line, the
  price formatting and the translated name template are the caller's.
 */
export function planDeliveryLineCreate(input: {
  readonly invoicePolicy: string;
  readonly baseValues: DeliveryLineValues;
  readonly formattedCost: string;
  readonly formatEstimatedCostName: (baseName: string, formattedCost: string) => string;
}): DeliveryLineValues {
  if (input.invoicePolicy !== 'real') return { ...input.baseValues };
  return {
    price_unit: 0,
    name: input.formatEstimatedCostName(input.baseValues.name, input.formattedCost),
  };
}

/**
 * `_prepare_procurement_values` (:46-50): the carrier routes fill in only when
 * the sale line has no route of its own.
 */
export function resolveProcurementRoutes(
  routeIds: readonly bigint[] | null,
  carrierRouteIds: readonly bigint[],
): readonly bigint[] {
  return routeIds && routeIds.length > 0 ? routeIds : carrierRouteIds;
}

/**
 * `_get_protected_fields` (:52-57): with the delivery cost update context and
 * only delivery lines selected, the price and name are no longer protected so
 * the real cost can be written on a locked order.
 */
export function filterProtectedFields(
  fields: readonly string[],
  input: { readonly allowDeliveryCostUpdate: boolean; readonly allDelivery: boolean },
): string[] {
  if (input.allowDeliveryCostUpdate && input.allDelivery) {
    return fields.filter((field) => field !== 'price_unit' && field !== 'name');
  }
  return [...fields];
}
