// Pure ports of event.event seat, sale date and limit computes.
// Source: odoo-old/addons/event/models/event_event.py (pinned 67611077d3ee)
//   _compute_seats              :253-285
//   _compute_event_registrations_started :287-296
//   _compute_start_sale_date    :338-344
//   _compute_seats_max          :453-463
//   _compute_seats_limited      :465-475
//   _onchange_seats_max         :621-632
// The ORM searches, groups and writes stay in the caller; a recordset is one
// value here and the caller loops.

export interface SeatsValues {
  readonly seatsReserved: number;
  readonly seatsUsed: number;
  readonly seatsAvailable: number;
  readonly seatsTaken: number;
}

export interface SeatsInput {
  readonly seatsMax: number;
  readonly eventSlotCount: number;
  readonly isMultiSlots: boolean;
  /** Registrations in state 'open' (active). */
  readonly openRegistrations: number;
  /** Registrations in state 'done' (active). */
  readonly doneRegistrations: number;
}

/**
 * `_compute_seats` (event_event.py:253-285): reserved counts open
 * registrations and used counts done ones; with slots the maximum is per slot.
 * A non-positive maximum leaves the available seats at zero.
 */
export function computeSeats(input: SeatsInput): SeatsValues {
  const seatsReserved = input.openRegistrations;
  const seatsUsed = input.doneRegistrations;
  const seatsTaken = seatsReserved + seatsUsed;
  const seatsMax = input.isMultiSlots ? input.seatsMax * input.eventSlotCount : input.seatsMax;
  return {
    seatsReserved,
    seatsUsed,
    seatsAvailable: seatsMax > 0 ? seatsMax - seatsTaken : 0,
    seatsTaken,
  };
}

export interface RegistrationsStartedInput {
  readonly startSaleDatetime: Date | null;
  readonly now: Date;
}

/**
 * `_compute_event_registrations_started` (event_event.py:287-296): started
 * once the earliest ticket sale start has passed; true without one.
 */
export function computeRegistrationsStarted(input: RegistrationsStartedInput): boolean {
  return input.startSaleDatetime ? input.now >= input.startSaleDatetime : true;
}

export interface TicketSaleDates {
  readonly startSaleDatetime: Date | null;
  readonly isExpired: boolean;
}

/**
 * `_compute_start_sale_date` (event_event.py:338-344): the earliest start
 * among non-expired tickets, but only when every one of them has a start.
 */
export function computeStartSaleDate(tickets: readonly TicketSaleDates[]): Date | null {
  const startDates = tickets
    .filter((ticket) => !ticket.isExpired)
    .map((ticket) => ticket.startSaleDatetime);
  if (startDates.length === 0 || startDates.some((date) => !date)) {
    return null;
  }
  return new Date(Math.min(...startDates.map((date) => (date as Date).getTime())));
}

export interface SeatsMaxInput {
  readonly hasEventType: boolean;
  readonly eventTypeSeatsMax: number;
  readonly seatsMax: number;
}

/** `_compute_seats_max` (event_event.py:453-463): from the type, else kept or zero. */
export function computeSeatsMax(input: SeatsMaxInput): number {
  if (!input.hasEventType) {
    return input.seatsMax || 0;
  }
  return input.eventTypeSeatsMax || 0;
}

export interface SeatsLimitedInput {
  readonly hasEventType: boolean;
  readonly eventTypeHasSeatsLimitation: boolean;
  readonly seatsLimited: boolean;
}

/**
 * `_compute_seats_limited` (event_event.py:465-475): the type flag wins and a
 * false result stays false. Odoo recomputes only when event_type_id changes;
 * that dependency stays in the caller.
 */
export function computeSeatsLimited(input: SeatsLimitedInput): boolean {
  const typeHasSeatsLimitation = input.hasEventType && input.eventTypeHasSeatsLimitation;
  let seatsLimited = input.seatsLimited;
  if (typeHasSeatsLimitation !== seatsLimited) {
    seatsLimited = typeHasSeatsLimitation;
  }
  return seatsLimited;
}

export interface SeatsMaxWarning {
  readonly title: string;
  readonly message: string;
}

export interface OnchangeSeatsMaxInput {
  readonly seatsLimited: boolean;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
  readonly isMultiSlots: boolean;
  readonly slotCount: number;
}

/**
 * `_onchange_seats_max` (event_event.py:621-632): warns that lowering the
 * limit below the current registrations leaves extra registrations.
 */
export function onchangeSeatsMax(input: OnchangeSeatsMaxInput): SeatsMaxWarning | null {
  if (
    input.seatsLimited &&
    input.seatsMax &&
    input.seatsAvailable <= 0 &&
    (!input.isMultiSlots || input.slotCount > 0)
  ) {
    return {
      title: 'Update the limit of registrations?',
      message:
        'There are more registrations than this limit, the event will be sold out and the extra registrations will remain.',
    };
  }
  return null;
}
