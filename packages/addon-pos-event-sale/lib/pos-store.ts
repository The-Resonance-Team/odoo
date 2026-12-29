// Pure ports of the pos_event_sale PosStore patch.
// Source: odoo-old/addons/pos_event_sale/static/src/app/services/pos_store.js
// (pinned 67611077d3ee): addLineToCurrentOrder :10-16, settleSO :17-38,
// registerSettledAttendees :39-86. The browser services (models, dialog,
// notification, data RPC, ORM create) and the translated messages stay with
// the caller.

export interface SaleOrderLineRef {
  /** `sale_order_line_id.event_ticket_id`. */
  readonly event_ticket_id: bigint | null;
}

export interface PosLineValues {
  /** `sale_order_line_id` with its ticket, when the line came from a sale order. */
  readonly sale_order_line_id?: SaleOrderLineRef | null;
  /** `event_ticket_id` already on the values. */
  readonly event_ticket_id?: bigint | null;
}

/**
 * `addLineToCurrentOrder` (:10-16): a line added from a sale order line
 * inherits its event ticket. The source mutates `vals`; the port returns a
 * copy.
 */
export function applyEventTicketToLine(vals: PosLineValues): PosLineValues {
  const ticket = vals.sale_order_line_id?.event_ticket_id;
  if (!ticket) {
    return vals;
  }
  return { ...vals, event_ticket_id: ticket };
}

export interface SaleOrderLineData {
  /** The sale order line's raw record. */
  readonly raw: { readonly event_ticket_id: bigint | null };
}

/**
 * `settleSO` (:19-24): the ticket ids to read because the session does not
 * have them yet (a ticket whose sale period is over is not loaded at session
 * start). Falsy ids are skipped and the source order is kept.
 */
export function missingEventTicketIds(
  orderLines: readonly SaleOrderLineData[],
  loadedTicketIds: ReadonlySet<bigint>,
): bigint[] {
  return orderLines
    .map((line) => line.raw.event_ticket_id)
    .filter((id): id is bigint => id !== null && id !== 0n && !loadedTicketIds.has(id));
}

/**
 * `settleSO` (:28-32): only a quotation registers attendees on settlement;
 * a confirmed sale order registered them already.
 */
export function shouldRegisterSettledAttendees(saleOrderState: string): boolean {
  return saleOrderState === 'draft' || saleOrderState === 'sent';
}

export interface SettledPosLine {
  /** `event_ticket_id`; null when the line is not an event ticket. */
  readonly event_ticket_id: bigint | null;
  /** `sale_order_origin_id`, the sale order the line was settled from. */
  readonly sale_order_origin_id: { readonly id: bigint } | null;
}

/**
 * `settleSO` (:33-37): the order lines that came from this sale order and
 * carry an event ticket; each one registers its attendees.
 */
export function selectSettledAttendeeLines<T extends SettledPosLine>(
  lines: readonly T[],
  saleOrderId: bigint,
): T[] {
  return lines.filter(
    (line) => Boolean(line.event_ticket_id) && line.sale_order_origin_id?.id === saleOrderId,
  );
}

/**
 * `registerSettledAttendees` (:42): the attendee count, rounded like the
 * source's `Math.round` (half up toward +Infinity).
 */
export function registrationQuantity(qty: number): number {
  return Math.round(qty);
}

export type TicketSeatsAvailability = 'available' | 'no_seats';

/**
 * `registerSettledAttendees` (:48-53): the availability RPC returns null when
 * unlimited; otherwise fewer seats than attendees stops the registration.
 */
export function checkTicketSeatsAvailability(
  available: number | null,
  quantity: number,
): TicketSeatsAvailability {
  return available !== null && available < quantity ? 'no_seats' : 'available';
}

/**
 * `registerSettledAttendees` (:82): the answers sent with the registration,
 * the order-level answer overriding the registration's own.
 */
export function mergeRegistrationAnswers<T>(
  textAnswer: Readonly<Record<string, T>>,
  globalTextAnswer: Readonly<Record<string, T>>,
): [string, T][] {
  return Object.entries({ ...textAnswer, ...globalTextAnswer });
}
