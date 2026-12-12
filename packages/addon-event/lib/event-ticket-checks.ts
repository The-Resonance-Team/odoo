// Pure ports of event.event.ticket constraints and unlink guard.
// Source: odoo-old/addons/event/models/event_ticket.py (pinned 67611077d3ee)
//   _constrains_dates_coherency   :122-127
//   _constrains_limit_max_per_order :129-140
//   _constrains_entry_limit      :142-146
//   _unlink_except_if_registrations :200-205
// Checks return Odoo's message (or null when valid) instead of raising
// UserError; the ORM counts and the unlink stay in the caller.

export interface TicketDatesCheckInput {
  readonly startSaleDatetime: Date | null;
  readonly endSaleDatetime: Date | null;
  readonly ticketName: string;
}

/** `_constrains_dates_coherency` (:122-127). */
export function checkTicketDatesCoherency(input: TicketDatesCheckInput): string | null {
  if (
    input.startSaleDatetime &&
    input.endSaleDatetime &&
    input.startSaleDatetime.getTime() > input.endSaleDatetime.getTime()
  ) {
    return `The stop date cannot be earlier than the start date. Please check ticket ${input.ticketName}`;
  }
  return null;
}

export interface TicketLimitCheckInput {
  readonly seatsMax: number;
  readonly limitMaxPerOrder: number;
  readonly eventMaxTickets: number;
  readonly ticketName: string;
}

/** `_constrains_limit_max_per_order` (:129-140), first failing rule. */
export function checkTicketLimitMaxPerOrder(input: TicketLimitCheckInput): string | null {
  if (input.seatsMax && input.limitMaxPerOrder > input.seatsMax) {
    return `The limit per order cannot be greater than the maximum seats number. Please check ticket ${input.ticketName}`;
  }
  if (input.limitMaxPerOrder > input.eventMaxTickets) {
    return `The limit per order cannot be greater than ${input.eventMaxTickets}. Please check ticket ${input.ticketName}`;
  }
  if (input.limitMaxPerOrder < 0) {
    return `The limit per order must be positive. Please check ticket ${input.ticketName}`;
  }
  return null;
}

export interface TicketEntryRow {
  readonly name: string;
  readonly entryLimit: number;
}

/** `_constrains_entry_limit` (:142-146). */
export function checkTicketEntryLimit(tickets: readonly TicketEntryRow[]): string | null {
  const failing = tickets.filter((ticket) => ticket.entryLimit < 0);
  if (failing.length === 0) {
    return null;
  }
  return `The Entry Limit of event tickets ${failing.map((ticket) => ticket.name).join(', ')} cannot be lower than 0.`;
}

export interface TicketUnlinkCheckInput {
  /** `len(ticket.registration_ids)`. */
  readonly registrationCount: number;
  readonly names: readonly string[];
}

/** `_unlink_except_if_registrations` (:200-205). */
export function checkTicketUnlink(input: TicketUnlinkCheckInput): string | null {
  if (input.registrationCount === 0) {
    return null;
  }
  return (
    'The following tickets cannot be deleted while they have one or more registrations linked to them:\n- ' +
    input.names.join('\n- ')
  );
}
