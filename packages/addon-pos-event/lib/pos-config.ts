// Pure ports of pos_event pos.config and event_util seat updates.
// Source: odoo-old/addons/pos_event/models/pos_config.py (pinned
// 67611077d3ee) _update_events_seats :8-25 and
// static/src/app/utils/event_util.js updateSeats :1-24.

export interface EventSeatsSnapshot {
  readonly id: number;
  readonly seatsAvailable: number;
  readonly tickets: readonly { readonly id: number; readonly seatsAvailable: number }[];
  readonly slots: readonly { readonly id: number; readonly seatsAvailable: number }[];
}

/** The wire data sent as UPDATE_AVAILABLE_SEATS (snake_case keys). */
export interface EventSeatsUpdate {
  readonly event_id: number;
  readonly seats_available: number;
  readonly event_ticket_ids: readonly {
    readonly ticket_id: number;
    readonly seats_available: number;
  }[];
  readonly event_slot_ids: readonly {
    readonly slot_id: number;
    readonly seats_available: number;
  }[];
}

/** `pos.config._update_events_seats`: one notification payload per event. */
export function buildEventSeatsUpdate(events: readonly EventSeatsSnapshot[]): EventSeatsUpdate[] {
  return events.map((event) => ({
    event_id: event.id,
    seats_available: event.seatsAvailable,
    event_ticket_ids: event.tickets.map((ticket) => ({
      ticket_id: ticket.id,
      seats_available: ticket.seatsAvailable,
    })),
    event_slot_ids: event.slots.map((slot) => ({
      slot_id: slot.id,
      seats_available: slot.seatsAvailable,
    })),
  }));
}

export interface SeatUpdateTargets {
  readonly eventIds: ReadonlySet<number>;
  readonly ticketIds: ReadonlySet<number>;
  readonly slotIds: ReadonlySet<number>;
}

export interface SeatUpdates {
  readonly events: Map<number, number>;
  readonly tickets: Map<number, number>;
  readonly slots: Map<number, number>;
}

/**
 * `updateSeats` (event_util.js:1-24): for each payload event present in the
 * models apply the event seats, then each ticket and slot present in the
 * models; unknown ids are skipped. Later entries overwrite earlier ones.
 */
export function planSeatUpdates(
  data: readonly EventSeatsUpdate[],
  targets: SeatUpdateTargets,
): SeatUpdates {
  const events = new Map<number, number>();
  const tickets = new Map<number, number>();
  const slots = new Map<number, number>();
  for (const update of data) {
    if (!targets.eventIds.has(update.event_id)) {
      continue;
    }
    events.set(update.event_id, update.seats_available);
    for (const ticket of update.event_ticket_ids) {
      if (targets.ticketIds.has(ticket.ticket_id)) {
        tickets.set(ticket.ticket_id, ticket.seats_available);
      }
    }
    for (const slot of update.event_slot_ids) {
      if (targets.slotIds.has(slot.slot_id)) {
        slots.set(slot.slot_id, slot.seats_available);
      }
    }
  }
  return { events, tickets, slots };
}
