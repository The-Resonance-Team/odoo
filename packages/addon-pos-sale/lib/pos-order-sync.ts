// Pure decisions of the pos_sale `sync_from_ui` override
// (odoo-old/addons/pos_sale/models/pos_order.py:72-119, pinned 67611077d3ee).
// The super sync, the tax details of the down payment base lines, the section
// and down payment line creation and every write stay in the caller.

import { sameId, unique } from './types';

import type { Id, MaybeId } from './types';

/** One synced POS line, with the relations sync_from_ui reads resolved. */
export interface SyncedPosLine {
  readonly id: Id;
  readonly productId: MaybeId;
  readonly saleOrderOriginId: MaybeId;
  /** `sale_order_line_id`. */
  readonly saleOrderLineId: MaybeId;
  readonly refundedOrderlineId: MaybeId;
  /** `refunded_orderline_id.sale_order_origin_id`. */
  readonly refundedOrderlineSaleOrderOriginId?: MaybeId;
  /** `refunded_orderline_id.sale_order_line_id`. */
  readonly refundedOrderlineSaleOrderLineId?: MaybeId;
  readonly priceUnit: number;
  /**
   * `sale_order_origin_id.order_line.pos_order_line_ids |
   * refunded_orderline_id.sale_order_origin_id.order_line.pos_order_line_ids`
   * ids, resolved by the caller.
   */
  readonly usedPosLineIds?: readonly Id[];
}

/**
 * `used_pos_lines` (pos_order.py:80-81): the POS lines already consumed by the
 * origin sale order lines, deduplicated.
 */
export function collectUsedPosLineIds(lines: readonly SyncedPosLine[]): Id[] {
  return unique(lines.flatMap((line) => line.usedPosLineIds ?? []));
}

export interface DownpaymentLineSplit {
  /** `downpayment_pos_order_lines.filtered('refunded_orderline_id')`. */
  readonly refundLines: SyncedPosLine[];
  /** `downpayment_pos_order_lines - downpayment_refund_lines`. */
  readonly newLines: SyncedPosLine[];
}

/**
 * `sync_from_ui` (pos_order.py:82-85): a line is a down payment line when it
 * is not already used and sells the config's down payment product; refunds
 * carry a `refunded_orderline_id`.
 */
export function splitDownpaymentLines(
  lines: readonly SyncedPosLine[],
  usedPosLineIds: readonly Id[],
  downPaymentProductId: MaybeId,
): DownpaymentLineSplit {
  const used = new Set(usedPosLineIds);
  const downpaymentLines = lines.filter(
    (line) => !used.has(line.id) && sameId(line.productId, downPaymentProductId),
  );
  return {
    refundLines: downpaymentLines.filter((line) => line.refundedOrderlineId != null),
    newLines: downpaymentLines.filter((line) => line.refundedOrderlineId == null),
  };
}

/**
 * `sync_from_ui` (pos_order.py:87-92): refunding a down payment rewrites the
 * original sale order line price to the sum of its POS lines' price units
 * minus the refund's price unit.
 */
export function computeRefundedDownpaymentPriceUnit(
  originalPosLinePriceUnits: readonly number[],
  refundPriceUnit: number,
): number {
  return (
    originalPosLinePriceUnits.reduce((total, priceUnit) => total + priceUnit, 0) - refundPriceUnit
  );
}

/** A group of new down payment lines keyed by the sale order they pay. */
export interface DownpaymentLineGroup {
  readonly saleOrderId: MaybeId;
  readonly lineIds: readonly Id[];
}

/**
 * `so_x_pos_order_lines` (pos_order.py:94-95): `new_downpayment_lines.grouped(
 * lambda l: l.sale_order_origin_id or l.refunded_orderline_id.sale_order_origin_id)`,
 * an ordered dict in Odoo. A null key is kept: the caller skips it
 * (`if not sale_order: continue`).
 */
export function groupDownpaymentLines(lines: readonly SyncedPosLine[]): DownpaymentLineGroup[] {
  const groups = new Map<string, { saleOrderId: MaybeId; lineIds: Id[] }>();
  for (const line of lines) {
    const saleOrderId = line.saleOrderOriginId ?? line.refundedOrderlineSaleOrderOriginId ?? null;
    const key = String(saleOrderId);
    let group = groups.get(key);
    if (!group) {
      group = { saleOrderId, lineIds: [] };
      groups.set(key, group);
    }
    group.lineIds.push(line.id);
  }
  return [...groups.values()];
}

/** The refund plan of sync_from_ui: the sale line price unit writes, in order. */
export interface DownpaymentRefundWrite {
  readonly saleOrderLineId: Id;
  readonly priceUnit: number;
}

/**
 * `sync_from_ui` (pos_order.py:87-92) refund writes. Each refund line that has
 * a `refunded_orderline_id.sale_order_line_id` writes that sale line's price
 * unit; `originalPosLinePriceUnits` maps a sale order line id to its POS
 * lines' price units.
 */
export function planDownpaymentRefundWrites(
  refundLines: readonly SyncedPosLine[],
  originalPosLinePriceUnits: ReadonlyMap<Id, readonly number[]>,
): DownpaymentRefundWrite[] {
  const writes: DownpaymentRefundWrite[] = [];
  for (const line of refundLines) {
    const saleOrderLineId = line.refundedOrderlineSaleOrderLineId;
    if (saleOrderLineId == null) continue;
    writes.push({
      saleOrderLineId,
      priceUnit: computeRefundedDownpaymentPriceUnit(
        originalPosLinePriceUnits.get(saleOrderLineId) ?? [],
        line.priceUnit,
      ),
    });
  }
  return writes;
}
