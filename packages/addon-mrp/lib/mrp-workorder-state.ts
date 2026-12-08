// Pure port of the Odoo 20 mrp.workorder state compute.
// Source: odoo-old/addons/mrp/models/mrp_workorder.py
//   _compute_state :163-176
//
// The state is decided from the quantities ready/remaining/produced, the
// blocked-by workorders and whether the BoM produces continuously. The
// workorder recordset, its ORM dependency triggers and the state writes are not
// ported; uom.compare is @odoo/addon-uom.

import { compareProductUnit, type UnitOfMeasure } from '@odoo/addon-uom';

export type WorkorderState = 'blocked' | 'ready' | 'progress' | 'done' | 'cancel';

export interface WorkorderStateInput {
  /** The current workorder.state, read before the compute assigns it. */
  readonly state: WorkorderState;
  /** workorder.uom_id; null when the production has no unit. */
  readonly uom: UnitOfMeasure | null;
  /** 'Product Unit' decimal precision for uom.compare. */
  readonly digits: number;
  /** workorder.qty_ready. */
  readonly qtyReady: number;
  /** workorder.qty_remaining. */
  readonly qtyRemaining: number;
  /** workorder.qty_produced. */
  readonly qtyProduced: number;
  /** The states of blocked_by_workorder_ids, in recordset order. */
  readonly blockedByStates: readonly WorkorderState[];
  /** production_bom_id.continuous. */
  readonly bomContinuous: boolean;
}

/**
 * _compute_state (mrp_workorder.py:163-176): only a record with a unit, still
 * blocked or ready, is recomputed. Producing any quantity on a non-blocked
 * record moves it to progress; otherwise it is ready when every blocker is
 * cancelled/done or the ready quantity covers the remaining one on a
 * continuous production, and blocked otherwise.
 */
export function computeWorkorderState(input: WorkorderStateInput): WorkorderState {
  const { state, uom } = input;
  if (!uom || (state !== 'blocked' && state !== 'ready')) return state;

  const allBlockedByDone =
    input.blockedByStates.length === 0 ||
    input.blockedByStates.every((blocker) => blocker === 'cancel' || blocker === 'done');
  const hasQtyReady = compareProductUnit(input.qtyReady, 0, input.digits) > 0;
  const continuousProduction = input.blockedByStates.length === 0 || input.bomContinuous;
  const hasAllQtiesReady =
    compareProductUnit(input.qtyReady, input.qtyRemaining, input.digits) === 0 &&
    continuousProduction;

  if (input.qtyProduced !== 0 && state !== 'blocked') return 'progress';
  if (allBlockedByDone || hasAllQtiesReady || (hasQtyReady && continuousProduction)) {
    return 'ready';
  }
  return 'blocked';
}
