// Pure ports of the Odoo 20 purchase_mrp extensions of the MO overview report.
// Source: odoo-old/addons/purchase_mrp/report/mrp_report_mo_overview.py.
// Recordsets and searches stay in the caller: PO lines, moves and pickings are
// plain values, and currency conversion/rounding is a caller-supplied seam.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

export interface ExtraReplenishmentMove {
  /** move.raw_material_production_id, or null. */
  readonly rawMaterialProductionId: bigint | null;
  /** move.product_uom_qty, in uom. */
  readonly productUomQty: number;
  /** move.uom_id. */
  readonly uom: UnitOfMeasure;
}

export interface ExtraReplenishmentPoLine {
  readonly id: bigint;
  readonly orderId: bigint;
  /** purchase.order.line.product_qty, in uom. */
  readonly productQty: number;
  /** purchase.order.line.uom_id. */
  readonly uom: UnitOfMeasure;
  /** purchase.order.line.move_dest_ids._rollup_move_dests(). */
  readonly destMoves: readonly ExtraReplenishmentMove[];
}

export interface ExtraReplenishment {
  readonly name: 'purchase.order';
  readonly id: bigint;
  readonly cost: number;
  readonly quantity: number;
  readonly uom: UnitOfMeasure;
  readonly productionId: bigint | null;
}

export interface ExtraReplenishmentsInput {
  /** The draft/sent/approved PO lines of the product, in date_planned, id order. */
  readonly poLines: readonly ExtraReplenishmentPoLine[];
  /** self._calculate_po_price(po_line, quantity). */
  readonly calculatePoPrice: (poLine: ExtraReplenishmentPoLine, quantity: number) => number;
  /** decimal.precision('Product Unit'). */
  readonly productUnitDigits: number;
}

/**
 * _format_extra_replenishment (mrp_report_mo_overview.py:35-44): one overview
 * line for a quantity of a PO line, linked to a production when known.
 */
export function formatExtraReplenishment(input: {
  readonly orderId: bigint;
  readonly quantity: number;
  readonly cost: number;
  readonly uom: UnitOfMeasure;
  readonly productionId?: bigint | null;
}): ExtraReplenishment {
  return {
    name: 'purchase.order',
    id: input.orderId,
    cost: input.cost,
    quantity: input.quantity,
    uom: input.uom,
    productionId: input.productionId ?? null,
  };
}

/**
 * _get_extra_replenishments (mrp_report_mo_overview.py:10-33) for the given PO
 * lines: every destination move to a production consumes the line quantity
 * converted to the line UoM, and the remainder becomes one unlinked line.
 */
export function computeExtraReplenishments(input: ExtraReplenishmentsInput): ExtraReplenishment[] {
  const result: ExtraReplenishment[] = [];
  for (const poLine of input.poLines) {
    let lineQty = poLine.productQty;
    for (const move of poLine.destMoves) {
      if (move.rawMaterialProductionId === null) continue;
      const productionQty = Math.min(
        lineQty,
        computeQuantity(move.uom, move.productUomQty, poLine.uom, {
          digits: input.productUnitDigits,
        }),
      );
      result.push(
        formatExtraReplenishment({
          orderId: poLine.orderId,
          quantity: productionQty,
          cost: input.calculatePoPrice(poLine, productionQty),
          uom: poLine.uom,
          productionId: move.rawMaterialProductionId,
        }),
      );
      lineQty -= productionQty;
    }
    if (lineQty !== 0) {
      result.push(
        formatExtraReplenishment({
          orderId: poLine.orderId,
          quantity: lineQty,
          cost: input.calculatePoPrice(poLine, lineQty),
          uom: poLine.uom,
        }),
      );
    }
  }
  return result;
}

export interface ReplenishmentReceipt {
  /** _format_receipt_date's type: 'estimated', 'expected' or the caller's. */
  readonly type: string;
  readonly date: Date;
}

export interface ReplenishmentReceiptInput {
  /** doc_in._name. */
  readonly docName: string;
  /** purchase.order.state. */
  readonly state: string;
  /** purchase.order.date_planned. */
  readonly datePlanned: Date;
  /** picking_ids with state not in (done, cancel), their scheduled_date. */
  readonly openPickingScheduledDates: readonly Date[];
  /** super()._get_replenishment_receipt(doc_in, components). */
  readonly baseReceipt: ReplenishmentReceipt;
}

/**
 * _get_replenishment_receipt (mrp_report_mo_overview.py:46-54): a purchase
 * order not yet confirmed is estimated at its planned date; a confirmed one is
 * expected at the latest open picking date, or its planned date. The display
 * string and decorator are _format_receipt_date's, left to the caller.
 */
export function computeReplenishmentReceipt(
  input: ReplenishmentReceiptInput,
): ReplenishmentReceipt {
  if (input.docName !== 'purchase.order') return input.baseReceipt;
  if (input.state !== 'purchase') {
    return { type: 'estimated', date: input.datePlanned };
  }
  const plannedDate =
    input.openPickingScheduledDates.length > 0
      ? new Date(Math.max(...input.openPickingScheduledDates.map((date) => date.getTime())))
      : input.datePlanned;
  return { type: 'expected', date: plannedDate };
}
