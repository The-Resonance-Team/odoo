// Pure ports of the stock_delivery stock.move extensions.
// Source: odoo-old/addons/stock_delivery/models/stock_move.py (pinned
// 67611077d3ee), lines cited per function.
// Recordsets, rule records and ORM writes stay with the caller.

/**
 * `_cal_move_weight` (:30-35): a move with a positive product weight weighs
 * `product_qty * product.weight`; any other move weighs zero. The stored
 * column and its SQL init are storage, not behavior.
 */
export function computeMoveWeight(productQty: number, productWeight: number): number {
  return productWeight > 0.0 ? productQty * productWeight : 0;
}

export interface NewPickingCarrierInput {
  /** The super() picking values. */
  readonly baseValues: Readonly<Record<string, unknown>>;
  /** Any rule of the moves propagates the carrier. */
  readonly anyRulePropagates: boolean;
  /** The distinct carrier ids of the sale orders referenced by the moves. */
  readonly saleCarrierIds: readonly bigint[];
  /** The distinct carrier ids of the origin pickings. */
  readonly previousPickingCarrierIds: readonly bigint[];
  /** The origin pickings' tracking references, in recordset order. */
  readonly previousTrackingRefs: readonly (string | null)[];
}

/**
 * `_get_new_picking_values` (:37-51): without a propagating rule the super
 * values are kept. Otherwise the carrier is the single sale order carrier,
 * overridden by the single origin picking carrier, and the first origin
 * tracking reference is copied. Only truthy values are written.
 */
export function planNewPickingCarrierValues(
  input: NewPickingCarrierInput,
): Record<string, unknown> {
  if (!input.anyRulePropagates) return { ...input.baseValues };
  let carrierId: bigint | null = input.saleCarrierIds.length === 1 ? input.saleCarrierIds[0] : null;
  const trackingRef = input.previousTrackingRefs.find((ref) => Boolean(ref)) ?? null;
  const previousCarrierIds = [...new Set(input.previousPickingCarrierIds)];
  if (previousCarrierIds.length === 1) carrierId = previousCarrierIds[0];
  const values: Record<string, unknown> = { ...input.baseValues };
  if (carrierId != null) values.carrier_id = carrierId;
  if (trackingRef) values.carrier_tracking_ref = trackingRef;
  return values;
}

/**
 * `_key_assign_picking` (:53-55): the picking key includes the sale order's
 * carrier so two carriers never share a picking.
 */
export function computeAssignPickingKeys<K>(
  baseKeys: readonly K[],
  carrierId: bigint | null,
): (K | bigint | null)[] {
  return [...baseKeys, carrierId];
}

export interface ReturnDataInput {
  readonly carrierReturnsThroughPortal: boolean;
  readonly hasReturnLabels: boolean;
  /** The first return label, when any. */
  readonly firstLabelId: bigint | null;
  readonly firstLabelAccessToken: string | null;
}

/**
 * `_prepare_return_data` (:57-69): when the carrier offers portal returns and
 * the picking has a return label, the first label's content URL with its
 * access token is added to the super data. The base data is the caller's.
 */
export function planReturnShippingLabel(
  input: ReturnDataInput,
): { readonly shipping_label_url: string } | null {
  if (!input.carrierReturnsThroughPortal || !input.hasReturnLabels || input.firstLabelId == null) {
    return null;
  }
  return {
    shipping_label_url: `/web/content/${input.firstLabelId}?access_token=${input.firstLabelAccessToken ?? ''}`,
  };
}
