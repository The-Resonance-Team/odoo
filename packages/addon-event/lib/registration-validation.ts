// Pure ports of event.registration constraint and onchange checks.
// Source: odoo-old/addons/event/models/event_registration.py (pinned
// 67611077d3ee):
//   _check_event_slot   :211-217
//   _check_event_ticket :218-222
//   _onchange_event     :233-239
// The caller raises the returned message and writes the returned values.

export interface EventSlotCheckRegistration {
  readonly eventId: bigint;
  readonly slotId: bigint | null;
  /** `event_slot_id.event_id`; only read when a slot is set. */
  readonly slotEventId: bigint | null;
  readonly isMultiSlots: boolean;
}

/**
 * `_check_event_slot` (:211-217): first any slot that belongs to another
 * event, then any missing slot on a multi-slot event. Odoo raises on the first
 * failing check over the whole recordset; the port returns that message.
 */
export function checkEventSlot(
  registrations: readonly EventSlotCheckRegistration[],
): string | null {
  if (
    registrations.some(
      (registration) =>
        registration.slotId != null && registration.eventId !== registration.slotEventId,
    )
  ) {
    return 'Invalid event / slot choice';
  }
  if (
    registrations.some((registration) => registration.isMultiSlots && registration.slotId == null)
  ) {
    return 'Slot choice is mandatory on multi-slots events.';
  }
  return null;
}

export interface EventTicketCheckRegistration {
  readonly eventId: bigint;
  readonly ticketId: bigint | null;
  /** `event_ticket_id.event_id`; only read when a ticket is set. */
  readonly ticketEventId: bigint | null;
}

/** `_check_event_ticket` (:218-222): a ticket must belong to the event. */
export function checkEventTicket(
  registrations: readonly EventTicketCheckRegistration[],
): string | null {
  if (
    registrations.some(
      (registration) =>
        registration.ticketId != null && registration.eventId !== registration.ticketEventId,
    )
  ) {
    return 'Invalid event / ticket choice';
  }
  return null;
}

export interface EventOnchangeValues {
  readonly eventId: bigint;
  readonly slotId: bigint | null;
  readonly slotEventId: bigint | null;
  readonly ticketId: bigint | null;
  readonly ticketEventId: bigint | null;
}

export interface EventOnchangeResult {
  readonly slotId: bigint | null;
  readonly ticketId: bigint | null;
}

/**
 * `_onchange_event` (:233-239): a slot or ticket that belongs to another
 * event is cleared when the event changes.
 */
export function planEventOnchange(values: EventOnchangeValues): EventOnchangeResult {
  const slotId =
    values.slotId != null && values.eventId !== values.slotEventId ? null : values.slotId;
  const ticketId =
    values.ticketId != null && values.eventId !== values.ticketEventId ? null : values.ticketId;
  return { slotId, ticketId };
}
