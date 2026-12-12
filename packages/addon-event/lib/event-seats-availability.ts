// Pure ports of event.event seat availability.
// Source: odoo-old/addons/event/models/event_event.py (pinned 67611077d3ee)
//   _get_seats_availability    :711-746
//   _verify_seats_availability :748-791
// The ORM grouping, registration searches and the ValidationError stay in the
// caller; one recordset is one value here.

export interface SlotSeats {
  readonly seatsAvailable: number;
}

export interface TicketSeats {
  readonly seatsMax: number;
  readonly seatsAvailable: number;
}

export interface SeatAvailabilityCombination {
  readonly slot: SlotSeats | null;
  readonly ticket: TicketSeats | null;
  /** Registrations of this slot/ticket pair; read only when both are set. */
  readonly registered?: number;
}

export interface SeatAvailabilityInput {
  readonly seatsLimited: boolean;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
  readonly combinations: readonly SeatAvailabilityCombination[];
}

/**
 * `_get_seats_availability` (event_event.py:711-746): the remaining seats for
 * each slot/ticket combination, null when unconstrained. The event limit
 * applies per slot when a slot is given, then the ticket limit narrows it.
 */
export function getSeatsAvailability(input: SeatAvailabilityInput): (number | null)[] {
  return input.combinations.map(({ slot, ticket, registered = 0 }) => {
    let available: number | null = null;
    if (input.seatsLimited && input.seatsMax) {
      available = slot ? slot.seatsAvailable : input.seatsAvailable;
    }
    if (available !== 0 && ticket && ticket.seatsMax) {
      const ticketAvailable = slot ? ticket.seatsMax - registered : ticket.seatsAvailable;
      available = available === null ? ticketAvailable : Math.min(available, ticketAvailable);
    }
    return available;
  });
}

export interface SlotVerification extends SlotSeats {
  readonly displayName: string;
}

export interface TicketVerification extends TicketSeats {
  readonly name: string;
}

export interface SeatVerificationCombination {
  readonly slot: SlotVerification | null;
  readonly ticket: TicketVerification | null;
  readonly count: number;
  readonly registered?: number;
}

export interface VerifySeatsInput {
  readonly eventName: string;
  readonly seatsLimited: boolean;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
  readonly combinations: readonly SeatVerificationCombination[];
}

/** The Odoo ValidationError raised by `_verify_seats_availability`. */
export class SeatsAvailabilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SeatsAvailabilityError';
  }
}

/**
 * `_verify_seats_availability` (event_event.py:748-791): checks that each
 * requested count fits the remaining seats and raises the aggregated error.
 */
export function verifySeatsAvailability(input: VerifySeatsInput): void {
  const availabilities = getSeatsAvailability({
    seatsLimited: input.seatsLimited,
    seatsMax: input.seatsMax,
    seatsAvailable: input.seatsAvailable,
    combinations: input.combinations,
  });
  const soldOut: { name: string; missing: number }[] = [];
  input.combinations.forEach((combination, index) => {
    const available = availabilities[index];
    if (available === null || available >= combination.count) {
      return;
    }
    const { slot, ticket } = combination;
    const name =
      slot && ticket
        ? `${ticket.name} - ${slot.displayName}`
        : slot
          ? slot.displayName
          : ticket
            ? ticket.name
            : input.eventName;
    soldOut.push({ name, missing: combination.count - available });
  });
  if (soldOut.length > 0) {
    const info = soldOut.map((item) => `${item.name}: missing ${item.missing} seat(s)`);
    throw new SeatsAvailabilityError(
      `There are not enough seats available for ${input.eventName}:\n${info.join('\n')}`,
    );
  }
}
