// Pure decisions of the pos_self_order_event controller endpoints.
// Source: odoo-old/addons/pos_self_order_event/controllers/main.py
// (pinned 67611077d3ee):
//   get_slot_availability        :10-16
//   get_order_registrations_data :18-41
// The RPC routes, access checks, ORM browse/search and the tickets hash stay
// with the caller.

export interface SlotAvailabilityParams {
  readonly eventId?: number | null;
  readonly slotTickets?: readonly unknown[] | null;
}

/** `get_slot_availability` (:13-14): a missing event or ticket list is a 404. */
export function checkSlotAvailabilityParams(params: SlotAvailabilityParams): boolean {
  return Boolean(params.eventId && params.slotTickets?.length);
}

export interface RegistrationDataParams {
  readonly orderId?: number | null;
  readonly eventTicketId?: number | null;
}

/** `get_order_registrations_data` (:22-23): a missing order or ticket is a 404. */
export function checkRegistrationDataParams(params: RegistrationDataParams): boolean {
  return Boolean(params.orderId && params.eventTicketId);
}

export interface RegistrationsDataResponse {
  readonly eventId: number;
  readonly registrationIds: readonly number[];
  readonly ticketsHash: string;
}

/** The response shape at :37-41; the hash is computed by the caller. */
export function buildRegistrationsDataResponse(input: RegistrationsDataResponse): {
  event_id: number;
  registration_ids: readonly number[];
  tickets_hash: string;
} {
  return {
    event_id: input.eventId,
    registration_ids: input.registrationIds,
    tickets_hash: input.ticketsHash,
  };
}
