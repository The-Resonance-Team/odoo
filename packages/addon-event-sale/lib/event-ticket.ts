// Pure port of event_sale's event.event.ticket description override.
// Source: odoo-old/addons/event_sale/models/event_ticket.py (pinned
// 67611077d3ee): _get_ticket_multiline_description :8-14. The base method is
// odoo-old/addons/event/models/event_ticket.py:190-194 (the event display
// name), already ported in addon-event as computeTicketMultilineDescription.

export interface TicketDescriptionValues {
  /** product_id.description_sale. */
  readonly productDescriptionSale: string | null;
  /** super()._get_ticket_multiline_description(), the event display name. */
  readonly eventDescription: string;
}

/**
 * `_get_ticket_multiline_description` (:8-14): a product sale description
 * wins over the ticket name for the sale order line description, followed by
 * the event display name.
 */
export function computeTicketDescription(values: TicketDescriptionValues): string {
  if (values.productDescriptionSale) {
    return `${values.productDescriptionSale}\n${values.eventDescription}`;
  }
  return values.eventDescription;
}
