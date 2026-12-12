// Pure ports of event.type.ticket.
// Source: odoo-old/addons/event/models/event_type_ticket.py (pinned
// 67611077d3ee)
//   _compute_seats_limited        :27-30
//   _get_event_ticket_fields_whitelist :32-36

/** `_compute_seats_limited` (:27-30): a non-zero maximum limits the seats. */
export function computeTicketSeatsLimited(seatsMax: number): boolean {
  return seatsMax !== 0;
}

/** `_get_event_ticket_fields_whitelist` (:32-36): fields copied from type to event tickets. */
export function getEventTicketFieldsWhitelist(): readonly string[] {
  return ['sequence', 'name', 'description', 'seats_max'];
}
