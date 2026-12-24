// Pure ports of the pos_event product screen event selection flow.
// Source: odoo-old/addons/pos_event/static/src/app/screens/product_screen/
// product_screen.js (pinned 67611077d3ee) :13-304. Notifications, dialog
// service, ORM reads, model creates and prices stay in the caller.

import type { TicketQuantityLimit } from './event-configurator';

export interface ScreenProduct {
  readonly serviceTracking: string | null;
}

/** `products` getter (:13-16): hides the original service-tracking-event products. */
export function filterProductsForEventScreen<T extends ScreenProduct>(products: readonly T[]): T[] {
  return products.filter((product) => product.serviceTracking !== 'event');
}

export interface EventProductImage {
  readonly id: number;
  readonly image1024: string | false | null;
  readonly writeDate: string;
}

/** `getProductImage` (:17-24): the event image URL, or false when unset. */
export function buildEventProductImageUrl(event: EventProductImage): string | false {
  if (!event.image1024) {
    return false;
  }
  return (
    `/web/image?model=event.event&id=${event.id}&field=image_1024` + `&unique=${event.writeDate}`
  );
}

export interface EventRegistrationRef {
  readonly eventId: number | null;
  readonly eventSlotId: number | null;
  readonly eventTicketId: number | null;
  readonly isSynced: boolean;
}

/** The unsynced event registrations of all open orders for this event (:39-43). */
export function selectUnsyncedEventRegistrations(
  registrations: readonly EventRegistrationRef[],
  eventId: number,
): EventRegistrationRef[] {
  return registrations.filter(
    (registration) => registration.eventId === eventId && !registration.isSynced,
  );
}

/** `countRegs` (:59-64): matching slot/ticket, both optional. */
export function countEventRegistrations(
  registrations: readonly EventRegistrationRef[],
  slotId: number | null = null,
  ticketId: number | null = null,
): number {
  return registrations.filter(
    (registration) =>
      (!slotId || registration.eventSlotId === slotId) &&
      (!ticketId || registration.eventTicketId === ticketId),
  ).length;
}

/** `eventCurrentAvailability` (:46-49): event seats minus unsynced registrations, floored at zero. */
export function computeEventCurrentAvailability(
  eventSeatsAvailable: number,
  unsyncedRegistrations: readonly EventRegistrationRef[],
): number {
  return Math.max(eventSeatsAvailable - unsyncedRegistrations.length, 0);
}

/** Sold-out alert guard (:51): only a limited event with zero seats left. */
export function isEventSoldOut(
  eventSeatsLimited: boolean,
  eventCurrentAvailability: number,
): boolean {
  return eventSeatsLimited && eventCurrentAvailability === 0;
}

export const EVENT_SOLD_OUT_MESSAGE = 'No more seats available for this event';

export interface SellableTicketProduct {
  readonly serviceTracking: string | null;
}

export interface SellableTicket {
  readonly id: number;
  readonly product: SellableTicketProduct | null;
}

/** `tickets` filter (:31-33): tickets whose product tracks service as event. */
export function selectSellableEventTickets<T extends SellableTicket>(
  eventTickets: readonly T[],
): T[] {
  return eventTickets.filter(
    (ticket) => Boolean(ticket.product) && ticket.product?.serviceTracking === 'event',
  );
}

export interface FutureSlot {
  readonly id: number;
  readonly startDatetime: Date;
  readonly seatsAvailable: number;
}

/** Future slots used by the multi-slot flow (:83-85): strictly after now. */
export function selectFutureSlots<T extends FutureSlot>(slots: readonly T[], now: Date): T[] {
  return slots.filter((slot) => slot.startDatetime.getTime() > now.getTime());
}

/** The `(slot_id, ticket_id)` pairs sent to the RPC (:82-90): ticket-major, slot-minor. */
export function buildSlotTicketPairs(
  tickets: readonly { readonly id: number }[],
  slots: readonly { readonly id: number }[],
): [number, number][] {
  const pairs: [number, number][] = [];
  for (const ticket of tickets) {
    for (const slot of slots) {
      pairs.push([slot.id, ticket.id]);
    }
  }
  return pairs;
}

export interface SaleTicket {
  readonly id: number;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
  readonly limitMaxPerOrder: number | null;
}

export interface SingleSlotAvailabilityInput {
  readonly tickets: readonly SaleTicket[];
  readonly unsyncedRegistrations: readonly EventRegistrationRef[];
}

/** The non-multi-slot `avaibilityByTicket` reduce (:188-212). */
export function computeSingleSlotTicketAvailabilities(
  input: SingleSlotAvailabilityInput,
): Record<string, TicketQuantityLimit> {
  const result: Record<string, TicketQuantityLimit> = {};
  for (const ticket of input.tickets) {
    const openOrdersTicketRegCount = countEventRegistrations(
      input.unsyncedRegistrations,
      null,
      ticket.id,
    );
    const ticketSelectionMax = ticket.limitMaxPerOrder ?? 0;
    let availability: TicketQuantityLimit =
      ticket.seatsMax === 0 ? 'unlimited' : ticket.seatsAvailable - openOrdersTicketRegCount;
    if (ticketSelectionMax > 0) {
      availability =
        availability === 'unlimited'
          ? ticketSelectionMax
          : Math.min(ticketSelectionMax, availability);
    }
    if (availability !== 'unlimited') {
      availability = Math.max(0, availability);
    }
    result[String(ticket.id)] = availability;
  }
  return result;
}

export interface MultiSlotAvailabilityInput {
  readonly event: { readonly seatsLimited: boolean; readonly seatsMax: number };
  readonly slots: readonly FutureSlot[];
  readonly tickets: readonly SaleTicket[];
  readonly slotTicketAvailabilities: readonly (number | null)[];
  readonly unsyncedRegistrations: readonly EventRegistrationRef[];
}

/** The multi-slot `avaibilityByTicket` reduce (:96-134). */
export function computeMultiSlotTicketAvailabilities(
  input: MultiSlotAvailabilityInput,
): Record<string, Record<string, TicketQuantityLimit>> {
  const pairs = buildSlotTicketPairs(input.tickets, input.slots);
  const result: Record<string, Record<string, TicketQuantityLimit>> = {};
  input.slotTicketAvailabilities.forEach((availability, idx) => {
    const [slotId, ticketId] = pairs[idx];
    const currentCount = countEventRegistrations(input.unsyncedRegistrations, slotId, ticketId);
    const ticketSelectionMax =
      input.tickets.find((ticket) => ticket.id === ticketId)?.limitMaxPerOrder ?? 0;
    result[String(ticketId)] ??= {};
    let slotTicketAvailability: TicketQuantityLimit;
    if (availability === null) {
      slotTicketAvailability = 'unlimited';
    } else if (typeof availability === 'number') {
      slotTicketAvailability = availability - currentCount;
      if (input.event.seatsLimited && input.event.seatsMax) {
        const slotSeats = input.slots.find((slot) => slot.id === slotId)?.seatsAvailable ?? 0;
        slotTicketAvailability = Math.min(
          slotTicketAvailability,
          slotSeats - countEventRegistrations(input.unsyncedRegistrations, slotId),
        );
      }
    } else {
      slotTicketAvailability = 0;
    }
    if (ticketSelectionMax > 0) {
      slotTicketAvailability =
        slotTicketAvailability === 'unlimited'
          ? ticketSelectionMax
          : Math.min(ticketSelectionMax, slotTicketAvailability);
    }
    if (slotTicketAvailability !== 'unlimited') {
      slotTicketAvailability = Math.max(0, slotTicketAvailability);
    }
    result[String(ticketId)][String(slotId)] = slotTicketAvailability;
  });
  return result;
}

/** `isAvailable` for the non-multi-slot map (:213-215). */
export function hasAvailableSingleSlotTickets(
  availabilityByTicket: Readonly<Record<string, TicketQuantityLimit>>,
): boolean {
  return Object.values(availabilityByTicket).some(
    (availability) =>
      (typeof availability === 'number' && availability > 0) || availability === 'unlimited',
  );
}

/** `isAvailable` for the multi-slot nested map (:135-137). */
export function hasAvailableMultiSlotTickets(
  availabilityByTicket: Readonly<Record<string, Readonly<Record<string, TicketQuantityLimit>>>>,
): boolean {
  return Object.values(availabilityByTicket).some((bySlot) =>
    Object.values(bySlot).some(
      (availability) =>
        (typeof availability === 'number' && availability > 0) || availability === 'unlimited',
    ),
  );
}

export interface SlotAvailabilityPerSlotInput {
  readonly event: { readonly seatsLimited: boolean };
  readonly slots: readonly FutureSlot[];
  readonly tickets: readonly { readonly id: number }[];
  readonly availabilityByTicket: Readonly<
    Record<string, Readonly<Record<string, TicketQuantityLimit>>>
  >;
  readonly unsyncedRegistrations: readonly EventRegistrationRef[];
}

/** `availabilityPerSlot` (:149-178). */
export function computeSlotAvailabilityPerSlot(
  input: SlotAvailabilityPerSlotInput,
): Record<string, TicketQuantityLimit> {
  const result: Record<string, TicketQuantityLimit> = {};
  for (const slot of input.slots) {
    const slotAvailability = Math.max(
      slot.seatsAvailable - countEventRegistrations(input.unsyncedRegistrations, slot.id),
      0,
    );
    const ticketAvailabilities = input.tickets.map(
      (ticket) =>
        input.availabilityByTicket[String(ticket.id)][String(slot.id)] ??
        (0 as TicketQuantityLimit),
    );
    const slotTotalTicketAvailability: TicketQuantityLimit = ticketAvailabilities.includes(
      'unlimited',
    )
      ? 'unlimited'
      : ticketAvailabilities.reduce<number>(
          (sum, availability) => sum + (availability as number),
          0,
        );
    let availability: TicketQuantityLimit;
    if (!input.event.seatsLimited) {
      availability = slotTotalTicketAvailability;
    } else if (slotTotalTicketAvailability === 'unlimited') {
      availability = slotAvailability;
    } else {
      availability = Math.max(Math.min(slotAvailability, slotTotalTicketAvailability), 0);
    }
    result[String(slot.id)] = availability;
  }
  return result;
}

export interface PricedEventTicket {
  readonly price: number;
  readonly product: { readonly listPrice: number };
}

/** `priceExtra = ticket.price - ticket.product_id.lst_price` (:250). */
export function computeTicketPriceExtra(ticket: PricedEventTicket): number {
  return ticket.price - ticket.product.listPrice;
}
