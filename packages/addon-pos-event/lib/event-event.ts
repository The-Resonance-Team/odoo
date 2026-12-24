// Pure ports of pos_event event.event extensions.
// Source: odoo-old/addons/pos_event/models/event_event.py (pinned
// 67611077d3ee)
//   _compute_pos_price_total             :11-27
//   get_slot_tickets_availability_pos    :43-52
//   action_view_linked_pos_orders        :54-58
// The ORM read_group, currencies, xml action and raises stay in the caller.

import { getSeatsAvailability } from '@odoo/addon-event';
import type { Domain } from '@odoo/addon-event/registration';

export interface PosPriceEvent {
  readonly id: number;
  /** `event.currency_id`, the source currency of `_convert`. */
  readonly currencyId: number;
  readonly companyId: number | null;
}

export interface PosPriceLine {
  readonly eventId: number | null;
  readonly currencyId: number;
  readonly orderState: string;
  readonly priceSubtotalIncl: number;
}

export interface ComputePosPriceTotalInput {
  readonly events: readonly PosPriceEvent[];
  /** The `pos.order.line` rows of the read_group. */
  readonly lines: readonly PosPriceLine[];
  /** `self.env.company.id` used when the event has no company. */
  readonly companyId: number;
  /** `event.currency_id._convert(amount, lineCurrency, company)`. */
  readonly convert: (
    amount: number,
    fromCurrencyId: number,
    toCurrencyId: number,
    companyId: number,
  ) => number;
}

/**
 * `_compute_pos_price_total` (:11-27): sums the tax-included subtotals of
 * paid or done PoS orders per event, converted by currency group. Every
 * requested event is present with 0 when it has no matching lines.
 */
export function computePosPriceTotals(input: ComputePosPriceTotalInput): Map<number, number> {
  const events = new Map(input.events.map((event) => [event.id, event]));
  const totals = new Map<number, number>();
  for (const event of input.events) {
    totals.set(event.id, 0);
  }

  const groups = new Map<string, { eventId: number; currencyId: number; subtotal: number }>();
  for (const line of input.lines) {
    if (
      line.eventId == null ||
      !events.has(line.eventId) ||
      !['paid', 'done'].includes(line.orderState)
    ) {
      continue;
    }
    const key = `${line.eventId}:${line.currencyId}`;
    const group = groups.get(key);
    if (group) {
      group.subtotal += line.priceSubtotalIncl;
    } else {
      groups.set(key, {
        eventId: line.eventId,
        currencyId: line.currencyId,
        subtotal: line.priceSubtotalIncl,
      });
    }
  }

  for (const group of groups.values()) {
    const event = events.get(group.eventId);
    if (!event) {
      continue;
    }
    const companyId = event.companyId ?? input.companyId;
    const converted = input.convert(group.subtotal, event.currencyId, group.currencyId, companyId);
    totals.set(event.id, (totals.get(event.id) ?? 0) + converted);
  }
  return totals;
}

export interface SlotTicketSeatsInput {
  readonly seatsLimited: boolean;
  readonly seatsMax: number;
  readonly seatsAvailable: number;
  readonly slots: readonly { readonly id: number; readonly seatsAvailable: number }[];
  readonly tickets: readonly {
    readonly id: number;
    readonly seatsMax: number;
    readonly seatsAvailable: number;
  }[];
  /** The `(slot_id, ticket_id)` pairs passed to the RPC. */
  readonly slotTicketIds: readonly (readonly [number | null | false, number | null | false])[];
  /** Registration counts per "<slotId>:<ticketId>" read by the base helper. */
  readonly slotTicketRegistrations?: ReadonlyMap<string, number>;
}

/**
 * `get_slot_tickets_availability_pos` (:43-52): resolves each requested pair
 * into an event slot/ticket (or empty) and delegates to the event
 * `_get_seats_availability` at :711-746, whose grouping is caller-supplied.
 */
export function getSlotTicketsAvailabilityPos(input: SlotTicketSeatsInput): (number | null)[] {
  const combinations = input.slotTicketIds.map(([slotId, ticketId]) => {
    const slot = slotId ? (input.slots.find((item) => item.id === slotId) ?? null) : null;
    const ticket = ticketId ? (input.tickets.find((item) => item.id === ticketId) ?? null) : null;
    const registered =
      slot && ticket ? (input.slotTicketRegistrations?.get(`${slot.id}:${ticket.id}`) ?? 0) : 0;
    return { slot, ticket, registered };
  });
  return getSeatsAvailability({
    seatsLimited: input.seatsLimited,
    seatsMax: input.seatsMax,
    seatsAvailable: input.seatsAvailable,
    combinations,
  });
}

/** `action_view_linked_pos_orders` (:54-58): the paid/done linked line domain. */
export function buildLinkedPosOrdersDomain(eventIds: readonly number[]): Domain {
  return [
    ['state', 'in', ['paid', 'done']],
    ['lines.event_ticket_id.event_id', 'in', [...eventIds]],
  ];
}

export const POS_ORDER_FORM_ACTION_XMLID = 'point_of_sale.action_pos_pos_form';
