// Pure ports of the website_event_sale cart line lookup and creation values.
// Source: odoo-old/addons/website_event_sale/models/sale_order.py
//   sale.order._cart_find_product_line    :10-17
//   sale.order._prepare_order_line_values :77-95

import { EventSaleUserError } from './errors';

/** The event part of a cart line. */
export interface CartProductLine {
  readonly eventSlotId: number | null;
  readonly eventTicketId: number | null;
}

export interface CartLineFilter {
  readonly eventSlotId: number | null;
  readonly eventTicketId: number | null;
}

/**
 * `_cart_find_product_line` (sale_order.py:10-17): without a slot or ticket
 * the super lines are kept; otherwise only lines of the exact slot and
 * ticket pair. Odoo compares `.id` values, so two unset values are equal.
 */
export function filterCartProductLines<T extends CartProductLine>(
  lines: readonly T[],
  filter: CartLineFilter,
): T[] {
  const eventSlotId = filter.eventSlotId ?? null;
  const eventTicketId = filter.eventTicketId ?? null;
  if (!eventSlotId && !eventTicketId) {
    return [...lines];
  }
  return lines.filter(
    (line) =>
      (line.eventSlotId ?? null) === eventSlotId && (line.eventTicketId ?? null) === eventTicketId,
  );
}

/** The ticket fields `_prepare_order_line_values` copies onto the line. */
export interface OrderLineTicket {
  readonly id: number;
  readonly productId: number;
  readonly eventId: number;
}

export interface PrepareOrderLineValuesInput {
  /** The values built by the super implementation. */
  readonly values: Readonly<Record<string, unknown>>;
  readonly productId: number;
  readonly eventTicketId: number | null;
  readonly eventSlotId: number | null;
  /**
   * `event.event.ticket.browse(event_ticket_id)`. Odoo does not call
   * `exists()` here; a missing ticket browses an empty record whose
   * product id is False, which mismatches the product and raises.
   */
  readonly ticket: OrderLineTicket | null;
}

/**
 * `_prepare_order_line_values` (sale_order.py:77-95): with a ticket, the line
 * values also carry its event, ticket and slot; the ticket must sell the
 * product being added.
 */
export function prepareOrderLineValues(
  input: PrepareOrderLineValuesInput,
): Record<string, unknown> {
  if (!input.eventTicketId) {
    return { ...input.values };
  }
  if (!input.ticket || input.ticket.productId !== input.productId) {
    throw new EventSaleUserError("The ticket doesn't match with this product.");
  }
  return {
    ...input.values,
    event_id: input.ticket.eventId,
    event_ticket_id: input.ticket.id,
    event_slot_id: input.eventSlotId ?? null,
  };
}
