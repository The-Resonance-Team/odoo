// Pure ports of the Odoo 20 mrp.workorder quantity computes.
// Source: odoo-old/addons/mrp/models/mrp_workorder.py
//   _compute_qty_ready     :219-239
//   _compute_is_produced   :318-322
//   _compute_qty_to_produce :1126-1132
//
// Plain values only: no recordset, ORM cache or database. The blocked-by
// workorders are reduced to the fields the computes read, and uom.compare is
// compareProductUnit from @odoo/addon-uom.

import { compareProductUnit, type UnitOfMeasure } from '@odoo/addon-uom';

import type { WorkorderState } from './mrp-workorder-state';

/** The blocked_by_workorder_ids fields _compute_qty_ready reads. */
export interface QtyReadyBlocker {
  readonly state: WorkorderState;
  readonly qtyProduced: number;
  readonly qtyReportedFromPreviousWo: number;
}

export interface QtyReadyInput {
  /** workorder.state. */
  readonly state: WorkorderState;
  /** workorder.qty_remaining. */
  readonly qtyRemaining: number;
  /** workorder.qty_produced. */
  readonly qtyProduced: number;
  /** workorder.qty_reported_from_previous_wo. */
  readonly qtyReportedFromPreviousWo: number;
  /** blocked_by_workorder_ids, in recordset order. */
  readonly blockedByWorkorders: readonly QtyReadyBlocker[];
}

/**
 * _compute_qty_ready (mrp_workorder.py:219-239): a done or cancelled workorder
 * has no ready quantity. Without blockers, or with only cancelled ones, the
 * whole remaining quantity is ready; otherwise it is capped by the quantity
 * produced plus carried by every non-cancelled blocker, and the workorder's own
 * produced and carried quantities are removed again (so the result can be
 * negative).
 */
export function computeQtyReady(input: QtyReadyInput): number {
  if (input.state === 'done' || input.state === 'cancel') return 0;

  const noPendingBlocker =
    input.blockedByWorkorders.length === 0 ||
    input.blockedByWorkorders.every((blocker) => blocker.state === 'cancel');
  if (noPendingBlocker) return input.qtyRemaining;

  let qtyReady = input.qtyRemaining + input.qtyProduced;
  for (const blocker of input.blockedByWorkorders) {
    if (blocker.state !== 'cancel') {
      qtyReady = Math.min(qtyReady, blocker.qtyProduced + blocker.qtyReportedFromPreviousWo);
    }
  }
  return qtyReady - input.qtyProduced - input.qtyReportedFromPreviousWo;
}

export interface IsProducedInput {
  /** workorder.qty_produced. */
  readonly qtyProduced: number;
  /** workorder.qty_production. */
  readonly qtyProduction: number;
  /** production_id.uom_id; null is Odoo's empty unit recordset. */
  readonly unit: UnitOfMeasure | null;
  /** 'Product Unit' decimal precision for uom.compare. */
  readonly digits: number;
}

/**
 * _compute_is_produced (mrp_workorder.py:318-322): the workorder has produced
 * at least the production quantity, compared in the production unit. Without a
 * production unit Odoo's filtered loop leaves the default false.
 */
export function computeIsProduced(input: IsProducedInput): boolean {
  if (!input.unit) return false;
  return compareProductUnit(input.qtyProduced, input.qtyProduction, input.digits) >= 0;
}

export interface QtyToProduceInput {
  /** workorder.state. */
  readonly state: WorkorderState;
  /** workorder.qty_production. */
  readonly qtyProduction: number;
  /** workorder.qty_reported_from_previous_wo. */
  readonly qtyReportedFromPreviousWo: number;
}

/**
 * _compute_qty_to_produce (mrp_workorder.py:1126-1132): a cancelled workorder
 * produces nothing; otherwise the production quantity minus what was carried
 * from the previous workorder, never negative.
 */
export function computeQtyToProduce(input: QtyToProduceInput): number {
  if (input.state === 'cancel') return 0;
  return Math.max(input.qtyProduction - input.qtyReportedFromPreviousWo, 0);
}
