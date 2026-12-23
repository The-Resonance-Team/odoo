/**
 * Pure port of l10n_in_pos/models/account_move.py:9-14
 * (`account.move._compute_l10n_in_state_id`). The superclass compute is not
 * ported: these functions decide the Indian state the override assigns.
 */

/** The move fields `_compute_l10n_in_state_id` reads (account_move.py:11). */
export interface PosMoveStateInput {
  /** `country_code`. */
  readonly countryCode: string | null;
  /** `l10n_in_state_id`, the value the superclass compute may already have set. */
  readonly l10nInStateId: number | null;
  /** `journal_id.type`. */
  readonly journalType: string;
  /** `bool(pos_session_ids)`. */
  readonly hasPosSession: boolean;
  /** `bool(reversed_pos_order_id)`. */
  readonly hasReversedPosOrder: boolean;
}

/**
 * The filter of account_move.py:11: an Indian sale move without a state that
 * belongs to a POS session or reverses a POS order.
 */
export function needsL10nInState(move: PosMoveStateInput): boolean {
  return (
    move.countryCode === 'IN' &&
    !move.l10nInStateId &&
    move.journalType === 'sale' &&
    (move.hasPosSession || move.hasReversedPosOrder)
  );
}

/**
 * The value the override assigns (account_move.py:12-13): the company state
 * for the filtered moves, the existing state otherwise.
 */
export function l10nInStateForMove(
  move: PosMoveStateInput,
  companyStateId: number | null,
): number | null {
  return needsL10nInState(move) ? companyStateId : move.l10nInStateId;
}
