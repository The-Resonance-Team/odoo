import { describe, expect, test } from 'bun:test';

import { EventSaleUserError, filterCartProductLines, prepareOrderLineValues } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_sale/models/sale_order.py.

describe('filterCartProductLines (sale_order.py:10-17)', () => {
  const lines = [
    { id: 1, eventSlotId: 7, eventTicketId: 9 },
    { id: 2, eventSlotId: null, eventTicketId: 9 },
    { id: 3, eventSlotId: 7, eventTicketId: 10 },
    { id: 4, eventSlotId: null, eventTicketId: null },
  ];

  test('without a slot or ticket every super line is kept', () => {
    // sale_order.py:14-15.
    expect(filterCartProductLines(lines, { eventSlotId: null, eventTicketId: null })).toEqual(
      lines,
    );
  });

  test('a slot and ticket pair keeps the exact pair', () => {
    // sale_order.py:17 compares both `.id` values.
    expect(
      filterCartProductLines(lines, { eventSlotId: 7, eventTicketId: 9 }).map((l) => l.id),
    ).toEqual([1]);
    expect(
      filterCartProductLines(lines, { eventSlotId: null, eventTicketId: 9 }).map((l) => l.id),
    ).toEqual([2]);
  });

  test('a ticket without slot matches only lines without slot', () => {
    expect(filterCartProductLines(lines, { eventSlotId: null, eventTicketId: 10 })).toEqual([]);
  });

  test('does not mutate the input', () => {
    const copy = filterCartProductLines(lines, { eventSlotId: null, eventTicketId: null });
    copy.pop();
    expect(lines).toHaveLength(4);
  });
});

describe('prepareOrderLineValues (sale_order.py:77-95)', () => {
  test('without a ticket the super values are returned unchanged', () => {
    // sale_order.py:83-84.
    expect(
      prepareOrderLineValues({
        values: { product_id: 5, name: 'Event' },
        productId: 5,
        eventTicketId: null,
        eventSlotId: null,
        ticket: null,
      }),
    ).toEqual({ product_id: 5, name: 'Event' });
  });

  test('with a matching ticket the event, ticket and slot are added', () => {
    // sale_order.py:91-93.
    expect(
      prepareOrderLineValues({
        values: { product_id: 5 },
        productId: 5,
        eventTicketId: 9,
        eventSlotId: 7,
        ticket: { id: 9, productId: 5, eventId: 3 },
      }),
    ).toEqual({ product_id: 5, event_id: 3, event_ticket_id: 9, event_slot_id: 7 });
  });

  test('an absent slot is stored as null', () => {
    expect(
      prepareOrderLineValues({
        values: {},
        productId: 5,
        eventTicketId: 9,
        eventSlotId: null,
        ticket: { id: 9, productId: 5, eventId: 3 },
      }),
    ).toEqual({ event_id: 3, event_ticket_id: 9, event_slot_id: null });
  });

  test('a ticket selling another product raises the Odoo UserError', () => {
    // sale_order.py:88-89.
    expect(() =>
      prepareOrderLineValues({
        values: {},
        productId: 5,
        eventTicketId: 9,
        eventSlotId: null,
        ticket: { id: 9, productId: 6, eventId: 3 },
      }),
    ).toThrow(EventSaleUserError);
    expect(() =>
      prepareOrderLineValues({
        values: {},
        productId: 5,
        eventTicketId: 9,
        eventSlotId: null,
        ticket: { id: 9, productId: 6, eventId: 3 },
      }),
    ).toThrow("The ticket doesn't match with this product.");
  });

  test('a missing ticket browses an empty record and mismatches too', () => {
    // Odoo browses without exists(): ticket.product_id.id is False.
    expect(() =>
      prepareOrderLineValues({
        values: {},
        productId: 5,
        eventTicketId: 9,
        eventSlotId: null,
        ticket: null,
      }),
    ).toThrow("The ticket doesn't match with this product.");
  });

  test('does not mutate the super values', () => {
    const values = { product_id: 5 };
    prepareOrderLineValues({
      values,
      productId: 5,
      eventTicketId: 9,
      eventSlotId: null,
      ticket: { id: 9, productId: 5, eventId: 3 },
    });
    expect(values).toEqual({ product_id: 5 });
  });
});
