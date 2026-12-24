// Pure ports of pos_event product card patches.
// Source: odoo-old/addons/pos_event/static/src/app/components/product_card/
// product_card.js (pinned 67611077d3ee) :7-50.

export interface ProductCardTicket {
  readonly seatsMax: number;
  readonly seatsAvailable: number;
}

export interface ProductCardSlot {
  readonly startDatetime: Date;
  readonly seatsAvailable: number;
  readonly event: { readonly seatsLimited: boolean };
}

export interface ProductCardEvent {
  readonly seatsLimited: boolean;
  readonly seatsAvailable: number;
  readonly eventTicketIds?: readonly ProductCardTicket[];
}

/** `isEventMultiSlot`: a product linked to an event and the event multi-slotted. */
export function computeIsEventMultiSlot(eventId: unknown, isMultiSlots: boolean): boolean {
  return Boolean(eventId) && isMultiSlots;
}

/** `displayRemainingSeats`: event products show seats for multi-slot or limited tickets. */
export function computeDisplayRemainingSeats(
  eventId: unknown,
  isMultiSlots: boolean,
  totalTicketSeats: number,
): boolean {
  return (
    Boolean(eventId) && (computeIsEventMultiSlot(eventId, isMultiSlots) || totalTicketSeats > 0)
  );
}

/**
 * `totalFutureSlots`: future slots that are not part of a limited event with
 * no seat left; a missing event or slot list counts zero.
 */
export function computeTotalFutureSlots(
  eventId: unknown,
  slots: readonly ProductCardSlot[] | null | undefined,
  now: Date,
): number {
  if (!eventId || !slots) {
    return 0;
  }
  return slots.filter(
    (slot) =>
      slot.startDatetime.getTime() > now.getTime() &&
      (!slot.event.seatsLimited || Boolean(slot.seatsAvailable)),
  ).length;
}

/**
 * `totalTicketSeats` (:26-49): 0 means unlimited, -1 sold out. An unlimited
 * ticket respects a limited event's seats; otherwise seats are summed (or
 * the event's seats when not limited) and floored to -1 when zero.
 */
export function computeTotalTicketSeats(event: ProductCardEvent | null | undefined): number {
  const eventTickets = event?.eventTicketIds;
  const hasUnlimitedTickets = eventTickets?.some((ticket) => ticket.seatsMax === 0);
  const ticketsSeatsAvailable = eventTickets?.reduce(
    (acc, ticket) => acc + ticket.seatsAvailable,
    0,
  );
  if (!eventTickets?.length || (event && !event.seatsLimited && hasUnlimitedTickets)) {
    return 0;
  }
  if (event?.seatsLimited && hasUnlimitedTickets) {
    return event.seatsAvailable || -1;
  }
  if (event && !event.seatsLimited && !hasUnlimitedTickets) {
    return ticketsSeatsAvailable || -1;
  }
  return Math.min(event?.seatsAvailable ?? 0, ticketsSeatsAvailable ?? 0) || -1;
}
