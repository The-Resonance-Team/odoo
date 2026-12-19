import { describe, expect, test } from 'bun:test';

import {
  checkEventRegistrationTicket,
  computeEventId,
  computeEventRelated,
  planInitRegistrations,
  planProductUomReadonly,
} from '../index';

import type { EventTicketCheckLine, RegistrationInitLine } from '../index';

// Odoo 20 source: odoo-old/addons/event_sale/models/sale_order_line.py
// (pinned 67611077d3ee):
//   _check_event_registration_ticket :25-36
//   _compute_product_uom_readonly   :38-42
//   _init_registrations            :44-68
//   _compute_event_id              :70-76
//   _compute_event_related         :78-87
// Odoo cases: odoo-old/addons/event_sale/tests/test_event_sale.py
//   test_event_crm_sale, test_adjusted_quantity_in_sale_order,
//   test_registration_state_on_so_confirmation, test_event_sale_free_confirm.

const ticketLine: EventTicketCheckLine = {
  productName: 'Event Ticket',
  serviceTracking: 'event',
  eventId: 1n,
  eventTicketId: 2n,
  eventSlotId: 3n,
  isMultiSlots: false,
};

const needsConfiguration =
  'The sale order line with the product Event Ticket needs an event, a ticket and a slot in case the event has multiple time slots.';

describe('checkEventRegistrationTicket (:25-36)', () => {
  test('an event line needs an event, a ticket and a multi-slot slot', () => {
    expect(checkEventRegistrationTicket(ticketLine)).toBeNull();
    expect(checkEventRegistrationTicket({ ...ticketLine, eventId: null })).toBe(needsConfiguration);
    expect(checkEventRegistrationTicket({ ...ticketLine, eventTicketId: null })).toBe(
      needsConfiguration,
    );
    expect(
      checkEventRegistrationTicket({ ...ticketLine, isMultiSlots: true, eventSlotId: null }),
    ).toBe(needsConfiguration);
    expect(
      checkEventRegistrationTicket({ ...ticketLine, isMultiSlots: true, eventSlotId: 3n }),
    ).toBeNull();
  });

  test('a non-event line is not checked', () => {
    expect(
      checkEventRegistrationTicket({
        ...ticketLine,
        serviceTracking: 'task',
        eventId: null,
        eventTicketId: null,
      }),
    ).toBeNull();
  });
});

describe('computeEventId (:70-76)', () => {
  test('the event only stays when its tickets sell the product', () => {
    const lines = [
      {
        id: 1n,
        productId: 11n,
        serviceTracking: 'event',
        eventId: 5n,
        ticketProductIds: [11n, 12n],
      },
      { id: 2n, productId: 11n, serviceTracking: 'event', eventId: 5n, ticketProductIds: [12n] },
      { id: 3n, productId: 11n, serviceTracking: 'task', eventId: 5n, ticketProductIds: [11n] },
      { id: 4n, productId: null, serviceTracking: 'event', eventId: 5n, ticketProductIds: [11n] },
      { id: 5n, productId: 11n, serviceTracking: 'event', eventId: null, ticketProductIds: [] },
    ];
    expect([...computeEventId(lines)]).toEqual([
      [1n, 5n],
      [2n, null],
      [3n, null],
      [4n, null],
      [5n, null],
    ]);
  });
});

describe('computeEventRelated (:78-87)', () => {
  test('a slot or ticket from another event clears', () => {
    const lines = [
      {
        id: 1n,
        eventId: 5n,
        eventSlotId: 7n,
        eventSlotEventId: 5n,
        eventTicketId: 8n,
        eventTicketEventId: 5n,
      },
      {
        id: 2n,
        eventId: 5n,
        eventSlotId: 7n,
        eventSlotEventId: 6n,
        eventTicketId: 8n,
        eventTicketEventId: 6n,
      },
      {
        id: 3n,
        eventId: null,
        eventSlotId: 7n,
        eventSlotEventId: 5n,
        eventTicketId: 8n,
        eventTicketEventId: 5n,
      },
    ];
    expect([...computeEventRelated(lines)]).toEqual([
      [1n, { eventSlotId: 7n, eventTicketId: 8n }],
      [2n, { eventSlotId: null, eventTicketId: null }],
      [3n, { eventSlotId: null, eventTicketId: null }],
    ]);
  });
});

describe('planProductUomReadonly (:38-42)', () => {
  test('event lines force the UoM readonly, the rest delegate', () => {
    expect(
      planProductUomReadonly([
        { id: 1n, eventId: 5n },
        { id: 2n, eventId: null },
        { id: 3n, eventId: 6n },
      ]),
    ).toEqual({ readonlyIds: [1n, 3n], delegatedIds: [2n] });
  });
});

describe('planInitRegistrations (:44-68)', () => {
  const line = (overrides: Partial<RegistrationInitLine>): RegistrationInitLine => ({
    id: 1n,
    orderId: 2n,
    serviceTracking: 'event',
    productUomQty: 3,
    priceTotal: 10,
    currencyRounding: 0.01,
    registrationStates: [],
    ...overrides,
  });

  test('one registration per missing attendee, paid ones in draft on a single order', () => {
    // test_registration_state_on_so_confirmation: the paid registration stays
    // draft after the order confirmation.
    expect(
      planInitRegistrations([line({ registrationStates: ['open', 'cancel', 'draft'] })], 1),
    ).toEqual([{ saleOrderLineId: 1n, saleOrderId: 2n, state: 'draft' }]);
  });

  test('free registrations stay open for the seat checks', () => {
    // test_event_sale_free_confirm: the registrations are open.
    expect(planInitRegistrations([line({ priceTotal: 0 })], 1)).toEqual([
      { saleOrderLineId: 1n, saleOrderId: 2n },
      { saleOrderLineId: 1n, saleOrderId: 2n },
      { saleOrderLineId: 1n, saleOrderId: 2n },
    ]);
  });

  test('a batch of several orders never forces draft', () => {
    expect(planInitRegistrations([line({ productUomQty: 1 })], 2)).toEqual([
      { saleOrderLineId: 1n, saleOrderId: 2n },
    ]);
  });

  test('the quantity truncates like the Python int', () => {
    expect(planInitRegistrations([line({ productUomQty: 2.9 })], 1)).toHaveLength(2);
  });

  test('non-event lines are skipped and enough registrations create nothing', () => {
    expect(planInitRegistrations([line({ serviceTracking: 'task' })], 1)).toEqual([]);
    // test_adjusted_quantity_in_sale_order: a reduced quantity creates nothing.
    expect(
      planInitRegistrations([line({ registrationStates: ['open', 'draft', 'open'] })], 1),
    ).toEqual([]);
  });
});
