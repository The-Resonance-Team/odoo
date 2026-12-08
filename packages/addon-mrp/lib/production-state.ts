// Pure port of Odoo 20 mrp.production._compute_state.
// Source: odoo-old/addons/mrp/models/mrp_production.py:607-633.
//
// The compute is a decision over already-resolved move and workorder states.
// The writes that move a production through those states (action_confirm,
// action_assign, button_mark_done, backorders) are not ported.

export type ProductionState = 'draft' | 'confirmed' | 'progress' | 'to_close' | 'done' | 'cancel';

export interface ProductionStateMove {
  /** stock.move.state. */
  readonly state: string;
  /** stock.move.picked. */
  readonly picked?: boolean;
}

export interface ProductionStateInput {
  /** The current production.state; null for a new record without one. */
  readonly state: ProductionState | null;
  /** production.uom_id is set. */
  readonly hasUom: boolean;
  /** production.id or production._origin.id is set. */
  readonly isPersisted: boolean;
  /** production.move_raw_ids. */
  readonly rawMoves: readonly ProductionStateMove[];
  /** production.move_finished_ids. */
  readonly finishedMoves: readonly ProductionStateMove[];
  /** mrp.workorder.state of each workorder. */
  readonly workorderStates: readonly string[];
}

/**
 * _compute_state (mrp_production.py:607-633): a production without state, UoM
 * or identity is draft; a cancelled production, or one whose finished moves are
 * all cancelled, is cancel; all raw and finished moves cancelled or done makes
 * it done; all workorders finished makes it to_close; a started workorder or a
 * picked component makes it progress. Otherwise the state is unchanged.
 */
export function computeProductionState(input: ProductionStateInput): ProductionState {
  const state = input.state;
  if (!state || !input.hasUom || !input.isPersisted) return 'draft';

  const isFinished = (move: ProductionStateMove) =>
    move.state === 'cancel' || move.state === 'done';

  if (
    state === 'cancel' ||
    (input.finishedMoves.length > 0 && input.finishedMoves.every((move) => move.state === 'cancel'))
  ) {
    return 'cancel';
  }
  if (
    state === 'done' ||
    (input.rawMoves.length > 0 &&
      input.rawMoves.every(isFinished) &&
      input.finishedMoves.every(isFinished))
  ) {
    return 'done';
  }
  if (
    input.workorderStates.length > 0 &&
    input.workorderStates.every(
      (workorderState) => workorderState === 'done' || workorderState === 'cancel',
    )
  ) {
    return 'to_close';
  }
  if (
    input.workorderStates.some(
      (workorderState) => workorderState === 'progress' || workorderState === 'done',
    ) ||
    input.rawMoves.some((move) => move.picked === true)
  ) {
    return 'progress';
  }
  return state;
}
