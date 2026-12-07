// Pure port of Odoo 20 stock.picking computes.
// Sources: odoo-old/addons/stock/models/stock_picking.py and
// odoo-old/addons/stock/models/stock_move.py for the state helper.
// Move and picking relations are already-resolved fields; the ORM store,
// recompute triggers and display strings are not ported.

import { compareProductUnit } from '@odoo/addon-uom';

export type MoveState =
  | 'draft'
  | 'waiting'
  | 'confirmed'
  | 'assigned'
  | 'partially_available'
  | 'done'
  | 'cancel';

export type PickingState = 'draft' | 'waiting' | 'confirmed' | 'assigned' | 'done' | 'cancel';

export interface HasTrackingMove {
  /** product_id.tracking; null when the move has no product. */
  readonly productTracking: string | null;
}

/**
 * _compute_has_tracking (stock_picking.py:223-225): a picking tracks lots when
 * any of its moves' products is tracked by lot or serial.
 */
export function computeHasTracking(moves: readonly HasTrackingMove[]): boolean {
  return moves.some((move) => move.productTracking === 'lot' || move.productTracking === 'serial');
}

/**
 * _compute_move_type (stock_picking.py:228-230): the picking shipping policy
 * is its picking type's move_type.
 */
export function computeMoveType(pickingType: { readonly moveType: string }): string {
  return pickingType.moveType;
}

export interface StateMove {
  readonly pickingId: bigint;
  readonly state: MoveState;
  readonly productUomQty: number;
  readonly procureMethod: string;
  readonly isScrap: boolean;
}

// Odoo's importance map (stock_move.py:1493-1498); unknown states rank 0.
const MOVE_STATE_IMPORTANCE: Readonly<Record<string, number>> = {
  assigned: 4,
  waiting: 3,
  partially_available: 2,
  confirmed: 1,
};

/**
 * _get_relevant_state_among_moves (stock_move.py:1482-1522): the state that
 * represents a set of moves. Moves are ordered by Odoo's importance map and
 * demand; a set with no pending move is assigned, a "deliver all at once"
 * picking reports confirmed while any move is only partially available, and a
 * picking with a less important move assigned is partially available.
 * Ties keep the caller's move order, like Python's stable sort.
 */
export function getRelevantStateAmongMoves(
  moves: readonly StateMove[],
  moveType: string,
): MoveState {
  const movesTodo = moves
    .filter(
      (move) =>
        move.state !== 'cancel' &&
        move.state !== 'done' &&
        !(move.state === 'assigned' && move.productUomQty === 0),
    )
    .sort(
      (left, right) =>
        (MOVE_STATE_IMPORTANCE[left.state] ?? 0) - (MOVE_STATE_IMPORTANCE[right.state] ?? 0) ||
        left.productUomQty - right.productUomQty,
    );
  if (movesTodo.length === 0) return 'assigned';
  if (moveType === 'one') {
    if (movesTodo.every((move) => !move.productUomQty)) return 'assigned';
    const mostImportantMove = movesTodo[0];
    if (mostImportantMove.state === 'confirmed') return 'confirmed';
    if (mostImportantMove.state === 'partially_available') return 'confirmed';
    return mostImportantMove.state || 'draft';
  }
  if (
    movesTodo[0].state !== 'assigned' &&
    movesTodo.some((move) => move.state === 'assigned' || move.state === 'partially_available')
  ) {
    return 'partially_available';
  }
  const leastImportantMove = movesTodo[movesTodo.length - 1];
  if (leastImportantMove.state === 'confirmed' && leastImportantMove.productUomQty === 0) {
    return 'assigned';
  }
  return leastImportantMove.state || 'draft';
}

/**
 * should_bypass_reservation (stock_location.py:406-408): supplier, customer,
 * inventory and production locations are virtual and need no reservation.
 */
export function shouldBypassReservation(usage: string): boolean {
  return (
    usage === 'supplier' || usage === 'customer' || usage === 'inventory' || usage === 'production'
  );
}

export interface PickingStateInput {
  readonly id: bigint;
  /** stock.picking.move_type, itself computed from picking_type_id.move_type. */
  readonly moveType: string;
  /** stock.picking.location_id.usage. */
  readonly locationUsage: string;
  /** All moves whose picking_id points at this picking, in search order. */
  readonly moves: readonly StateMove[];
}

/**
 * _compute_state (stock_picking.py:330-376): a picking with no move or any
 * draft move is draft; all moves cancelled is cancel; all cancelled or done is
 * done unless every done move was scrapped and a non-scrap cancellation exists;
 * otherwise a picking at a bypassing location with only make-to-stock moves is
 * assigned, else the relevant move state (partially available reports
 * assigned).
 */
export function computePickingState(input: PickingStateInput): PickingState {
  const moves = input.moves.filter((move) => move.pickingId === input.id);
  let anyDraft = false;
  let allCancel = true;
  let allCancelDone = true;
  let allDoneAreScrapped = true;
  let anyCancelAndNotScrapped = false;
  for (const move of moves) {
    anyDraft = anyDraft || move.state === 'draft';
    allCancel = allCancel && move.state === 'cancel';
    allCancelDone = allCancelDone && (move.state === 'cancel' || move.state === 'done');
    allDoneAreScrapped = allDoneAreScrapped && (move.state === 'done' ? move.isScrap : true);
    anyCancelAndNotScrapped = anyCancelAndNotScrapped || (move.state === 'cancel' && !move.isScrap);
  }
  if (moves.length === 0 || anyDraft) return 'draft';
  if (allCancel) return 'cancel';
  if (allCancelDone) {
    return allDoneAreScrapped && anyCancelAndNotScrapped ? 'cancel' : 'done';
  }
  if (
    shouldBypassReservation(input.locationUsage) &&
    moves.every((move) => move.procureMethod === 'make_to_stock')
  ) {
    return 'assigned';
  }
  const relevantState = getRelevantStateAmongMoves(moves, input.moveType);
  return relevantState === 'partially_available' ? 'assigned' : relevantState;
}

export interface ScheduledDateInput {
  /** Null for an unsaved record: Odoo's compute skips it. */
  readonly id: bigint | null;
  readonly moveType: string;
  readonly scheduledDate: Date | null;
  readonly now: Date;
  /** move.date for moves whose state is not done or cancel (date is required). */
  readonly moveDates: readonly Date[];
}

/**
 * _compute_scheduled_date (stock_picking.py:379-388): an as-soon-as-possible
 * (direct) picking takes the earliest pending move date and a "deliver all at
 * once" picking the latest; with no pending move it keeps its current date or
 * defaults to now. Odoo skips an unsaved picking, so its value is unchanged.
 */
export function computeScheduledDate(input: ScheduledDateInput): Date | null {
  if (input.id === null) return input.scheduledDate;
  if (input.moveDates.length === 0) return input.scheduledDate ?? input.now;
  const times = input.moveDates.map((date) => date.getTime());
  const selected = input.moveType === 'direct' ? Math.min(...times) : Math.max(...times);
  return new Date(selected);
}

export interface AvailabilityMove {
  readonly hasProduct: boolean;
  readonly state: string;
  readonly forecastAvailability: number;
  readonly productQty: number;
  readonly forecastExpectedDate: Date | null;
}

export interface AvailabilityPicking {
  readonly state: string;
  /** picking_type_id.code. */
  readonly pickingTypeCode: string | null;
  readonly scheduledDate: Date | null;
  readonly moves: readonly AvailabilityMove[];
}

export interface ProductsAvailabilityInput {
  readonly picking: AvailabilityPicking;
  /** Product Unit decimal precision, needed by uom.uom.compare. */
  readonly uomDigits: number;
}

export type ProductsAvailabilityState = 'available' | 'late' | 'expected' | null;

export interface ProductsAvailabilityResult {
  readonly state: ProductsAvailabilityState;
  /** The latest forecast expected date among moves that have one. */
  readonly forecastDate: Date | null;
}

/**
 * The decision half of _compute_products_availability
 * (stock_picking.py:271-301): only waiting/confirmed/assigned outgoing or
 * internal pickings are considered. A move whose forecast availability is
 * below its demand (zero for a draft move) makes the picking late; otherwise
 * the latest forecast expected date makes it late when past the scheduled date
 * and expected when not. Odoo's display strings ("Available", "Not
 * Available", "Exp %s") are out of scope; the caller renders them from the
 * state. Picking types other than these two read as null, like Odoo's False.
 */
export function computeProductsAvailability(
  input: ProductsAvailabilityInput,
): ProductsAvailabilityResult {
  const { picking } = input;
  const relevantStates = ['waiting', 'confirmed', 'assigned'];
  if (!relevantStates.includes(picking.state)) return { state: null, forecastDate: null };
  if (picking.pickingTypeCode !== 'outgoing' && picking.pickingTypeCode !== 'internal') {
    return { state: null, forecastDate: null };
  }
  const isShort = picking.moves.some(
    (move) =>
      move.hasProduct &&
      compareProductUnit(
        move.forecastAvailability,
        move.state === 'draft' ? 0 : move.productQty,
        input.uomDigits,
      ) === -1,
  );
  if (isShort) return { state: 'late', forecastDate: null };
  const expectedTimes = picking.moves
    .map((move) => move.forecastExpectedDate)
    .filter((date): date is Date => date !== null)
    .map((date) => date.getTime());
  if (expectedTimes.length === 0) return { state: 'available', forecastDate: null };
  const forecastDate = new Date(Math.max(...expectedTimes));
  const isLate =
    picking.scheduledDate !== null && picking.scheduledDate.getTime() < forecastDate.getTime();
  return { state: isLate ? 'late' : 'expected', forecastDate };
}
