// Pure ports of the stock_delivery stock.picking computes and decisions.
// Source: odoo-old/addons/stock_delivery/models/stock_picking.py (pinned
// 67611077d3ee), lines cited per function.
// The recordsets, the ORM writes, the attachment search and the wizard action
// construction stay with the caller.

export interface PickingMoveWeight {
  readonly weight: number;
  readonly state: string;
}

/** `_cal_weight` (:72-75): the picking weight is the sum of its non-cancel moves. */
export function computePickingWeight(moves: readonly PickingMoveWeight[]): number {
  return moves
    .filter((move) => move.state !== 'cancel')
    .reduce((sum, move) => sum + move.weight, 0);
}

export interface EstimatedWeightMove {
  /** move.product_qty. */
  readonly productQty: number;
  /** move.product_id.weight. */
  readonly productWeight: number;
}

/** `_get_estimated_weight` (:250-255): sum of product quantity times product weight. */
export function computeEstimatedWeight(moves: readonly EstimatedWeightMove[]): number {
  return moves.reduce((sum, move) => sum + move.productQty * move.productWeight, 0);
}

export interface ReturnMove {
  readonly hasOriginReturnedMove: boolean;
  /** move.location_dest_id.usage. */
  readonly locationDestUsage: string;
}

/**
 * `_compute_return_picking` (:50-56): only a carrier that can generate
 * returns looks at the moves, and a picking is a return when any move comes
 * from a returned move and ends in an internal location.
 */
export function computeIsReturnPicking(input: {
  readonly carrierCanGenerateReturn: boolean;
  readonly moves: readonly ReturnMove[];
}): boolean {
  if (!input.carrierCanGenerateReturn) return false;
  return input.moves.some(
    (move) => move.hasOriginReturnedMove && move.locationDestUsage === 'internal',
  );
}

/**
 * `get_multiple_carrier_tracking` (:65-70): the tracking URL is JSON, and an
 * unparsable or missing one is Odoo False.
 */
export function parseMultipleCarrierTracking(carrierTrackingUrl: string | null): unknown {
  if (!carrierTrackingUrl) return null;
  try {
    return JSON.parse(carrierTrackingUrl);
  } catch {
    return null;
  }
}

export interface PendingPaymentPicking {
  readonly pickingId: bigint;
  /** location_dest_id.usage. */
  readonly locationDestUsage: string;
  /** sale_id.transaction_ids._filtered_pending_pay_on_delivery() is non-empty. */
  readonly hasPendingPayOnDeliveryTransaction: boolean;
  /** sale_id.amount_unpaid. */
  readonly amountUnpaid: number;
  readonly saleOrderId: bigint | null;
}

/**
 * `_filtered_pending_payment_on_delivery` (:93-100): a picking waits for
 * payment when it delivers to a customer, its order has a pending
 * pay-on-delivery transaction and an unpaid amount. The result keeps the input
 * order, like the recordset.
 */
export function selectPendingPaymentPickings(
  pickings: readonly PendingPaymentPicking[],
): PendingPaymentPicking[] {
  return pickings.filter(
    (picking) =>
      picking.locationDestUsage === 'customer' &&
      picking.hasPendingPayOnDeliveryTransaction &&
      Boolean(picking.amountUnpaid),
  );
}

/** The unique sale order ids of the selected pickings, in first-seen order. */
export function selectPendingPaymentOrderIds(pickings: readonly PendingPaymentPicking[]): bigint[] {
  const orderIds: bigint[] = [];
  for (const picking of selectPendingPaymentPickings(pickings)) {
    if (picking.saleOrderId != null && !orderIds.includes(picking.saleOrderId)) {
      orderIds.push(picking.saleOrderId);
    }
  }
  return orderIds;
}

export interface PayOnDeliveryHookPlan {
  /** Whether the collect-payment wizard opens instead of validating directly. */
  readonly openWizard: boolean;
  /** The pickings the wizard is created for (button_validate_picking_ids). */
  readonly pickingIds: readonly bigint[];
}

/**
 * `_pre_action_done_hook` (:77-91): only an exact True super result is
 * followed by the notice, `skip_pay_on_delivery_notice` disables it, and the
 * wizard opens only when a pending payment picking exists.
 */
export function planPayOnDeliveryHook(input: {
  readonly superIsTrue: boolean;
  readonly skipNotice: boolean;
  readonly pendingPickingIds: readonly bigint[];
}): PayOnDeliveryHookPlan {
  const openWizard = input.superIsTrue && !input.skipNotice && input.pendingPickingIds.length > 0;
  return { openWizard, pickingIds: openWizard ? [...input.pendingPickingIds] : [] };
}

export interface NextTransfer {
  readonly pickingId: bigint;
  readonly hasCarrier: boolean;
  /** Any rule of the transfer's moves propagates the carrier. */
  readonly propagateCarrier: boolean;
}

export interface CarrierPropagationPlan {
  readonly pickingIds: readonly bigint[];
  readonly values: {
    readonly carrier_id: bigint;
    readonly carrier_tracking_ref: string | null;
  };
}

/**
 * `button_validate` (:102-116): after a successful validation, the carrier
 * and tracking reference of a picking are pushed to its next transfers that
 * have no carrier yet and whose moves follow a carrier-propagating rule. The
 * write with an empty selection is a no-op.
 */
export function planCarrierPropagation(input: {
  readonly hasCarrier: boolean;
  readonly carrierId: bigint;
  readonly carrierTrackingRef: string | null;
  readonly nextTransfers: readonly NextTransfer[];
}): CarrierPropagationPlan | null {
  if (!input.hasCarrier) return null;
  return {
    pickingIds: input.nextTransfers
      .filter((transfer) => !transfer.hasCarrier && transfer.propagateCarrier)
      .map((transfer) => transfer.pickingId),
    values: {
      carrier_id: input.carrierId,
      carrier_tracking_ref: input.carrierTrackingRef,
    },
  };
}

export interface CarrierExceptionNoteInput {
  /** Translated first line. */
  readonly line1: string;
  /** Translated second line. */
  readonly line2: string;
  /** Translated third line. */
  readonly line3: string;
  readonly pickingId: bigint;
  readonly pickingName: string;
  readonly exception: string;
}

/**
 * `_carrier_exception_note` (:118-123): the HTML note linking the picking and
 * quoting the exception. Translations are caller inputs and the result is a
 * plain string; Odoo wraps it in Markup for the activity note.
 */
export function buildCarrierExceptionNote(input: CarrierExceptionNoteInput): string {
  return (
    `<div> ${input.line1} <a href="#" data-oe-model="stock.picking" data-oe-id="${input.pickingId}"> ` +
    `${input.pickingName}</a>. ${input.line2}<div class="mt16"><p>${input.line3} ` +
    `${input.exception}</p></div></div>`
  );
}

export interface ConfirmationEmailPicking {
  readonly pickingId: bigint;
  readonly hasCarrier: boolean;
  readonly integrationLevel: string | null;
  readonly pickingTypeCode: string | null;
  readonly hasTrackingRef: boolean;
  readonly printsLabel: boolean;
  readonly userId: bigint | null;
}

/**
 * `_send_confirmation_email` (:125-153) per-picking carrier step: a carrier
 * picking is sent to the shipper when its integration rates and ships, it is
 * not an incoming operation, it has no tracking reference yet and its
 * operation type prints labels; any carrier picking is then marked processed.
 */
export function planConfirmationEmailCarrierStep(picking: ConfirmationEmailPicking): {
  readonly sendToShipper: boolean;
  readonly markProcessed: boolean;
} {
  return {
    sendToShipper:
      picking.hasCarrier &&
      picking.integrationLevel === 'rate_and_ship' &&
      picking.pickingTypeCode !== 'incoming' &&
      !picking.hasTrackingRef &&
      picking.printsLabel,
    markProcessed: picking.hasCarrier,
  };
}

export type CarrierExceptionAction =
  | { readonly kind: 'raise' }
  | {
      readonly kind: 'warn';
      readonly messageType: 'notification';
      readonly activityTypeXmlId: 'mail.mail_activity_data_warning';
      readonly scheduleToday: true;
    };

/**
 * `_send_confirmation_email` (:143-152): a carrier error is re-raised until a
 * carrier picking has been processed; afterwards it becomes a chatter
 * notification plus a warning activity so the already-shipped pickings stay
 * validated.
 */
export function classifyCarrierException(processedCarrierPicking: boolean): CarrierExceptionAction {
  if (!processedCarrierPicking) return { kind: 'raise' };
  return {
    kind: 'warn',
    messageType: 'notification',
    activityTypeXmlId: 'mail.mail_activity_data_warning',
    scheduleToday: true,
  };
}
