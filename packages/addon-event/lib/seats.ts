// Shared seat aggregation for event.event.ticket and event.slot.
// Source: odoo-old/addons/event/models/event_ticket.py:84-112 and
// odoo-old/addons/event/models/event_slot.py:111-139 (pinned 67611077d3ee).
// The SQL GROUP BY and the record updates stay in the caller.

export interface SeatsValues {
  readonly seatsReserved: number;
  readonly seatsUsed: number;
  readonly seatsAvailable: number;
  readonly seatsTaken: number;
}

/**
 * The seats compute both models share: open registrations are reserved, done
 * ones used, availability is only set under a positive maximum, taken is
 * their sum.
 */
export function computeSeatsFromCounts(
  countsByState: Readonly<Record<string, number>>,
  seatsMax: number,
): SeatsValues {
  const seatsReserved = countsByState.open ?? 0;
  const seatsUsed = countsByState.done ?? 0;
  const seatsAvailable = seatsMax > 0 ? seatsMax - (seatsReserved + seatsUsed) : 0;
  return { seatsReserved, seatsUsed, seatsAvailable, seatsTaken: seatsReserved + seatsUsed };
}
