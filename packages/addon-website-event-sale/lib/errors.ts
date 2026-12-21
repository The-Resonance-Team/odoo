// The Odoo exception raised by website_event_sale model code, as a class.
// Source: odoo-old/addons/website_event_sale/models/sale_order.py

/** Odoo's `UserError`, raised for a ticket or slot that cannot be used. */
export class EventSaleUserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EventSaleUserError';
  }
}
