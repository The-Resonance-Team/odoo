import { describe, expect, test } from 'bun:test';

import { planRegistrationCancellation } from '../index';
import type { PlanRegistrationCancellationInput } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_sale/models/sale_order.py:97-121.

const registrations = [
  {
    id: 103,
    state: 'open',
    saleOrderId: 1,
    eventSlotId: 7,
    eventTicketId: 9,
    createDate: '2026-01-03 10:00:00',
  },
  {
    id: 101,
    state: 'open',
    saleOrderId: 1,
    eventSlotId: 7,
    eventTicketId: 9,
    createDate: '2026-01-01 10:00:00',
  },
  {
    id: 102,
    state: 'open',
    saleOrderId: 1,
    eventSlotId: 7,
    eventTicketId: 9,
    createDate: '2026-01-02 10:00:00',
  },
  {
    id: 104,
    state: 'cancel',
    saleOrderId: 1,
    eventSlotId: 7,
    eventTicketId: 9,
    createDate: '2026-01-04 10:00:00',
  },
  {
    id: 105,
    state: 'open',
    saleOrderId: 1,
    eventSlotId: 7,
    eventTicketId: 10,
    createDate: '2026-01-05 10:00:00',
  },
  {
    id: 106,
    state: 'open',
    saleOrderId: 2,
    eventSlotId: 7,
    eventTicketId: 9,
    createDate: '2026-01-06 10:00:00',
  },
];

function input(
  overrides: Partial<PlanRegistrationCancellationInput>,
): PlanRegistrationCancellationInput {
  return {
    orderId: 1,
    oldQuantity: 3,
    orderLine: { eventSlotId: 7, eventTicketId: 9 },
    updatedLine: { productUomQty: 1, eventTicketId: 9 },
    registrations,
    ...overrides,
  };
}

describe('planRegistrationCancellation (sale_order.py:97-121)', () => {
  test('a decrease cancels the removed registrations from the offset', () => {
    // Ordered create_date asc: 101, 102, 103; offset 1, limit 2 -> 102, 103.
    expect(planRegistrationCancellation(input({}))).toEqual([102, 103]);
  });

  test('the offset is the new quantity and the limit the removed quantity', () => {
    expect(
      planRegistrationCancellation(
        input({ oldQuantity: 3, updatedLine: { productUomQty: 2, eventTicketId: 9 } }),
      ),
    ).toEqual([103]);
  });

  test('an increase cancels nothing', () => {
    // The walrus condition `(diff := old - new) > 0` is false.
    expect(
      planRegistrationCancellation(
        input({ oldQuantity: 1, updatedLine: { productUomQty: 3, eventTicketId: 9 } }),
      ),
    ).toEqual([]);
  });

  test('a line without ticket or an absent updated line cancels nothing', () => {
    expect(
      planRegistrationCancellation(
        input({ updatedLine: { productUomQty: 1, eventTicketId: null } }),
      ),
    ).toEqual([]);
    expect(planRegistrationCancellation(input({ updatedLine: null }))).toEqual([]);
  });

  test('cancelled, other ticket, other slot and other order registrations are skipped', () => {
    const kept = planRegistrationCancellation(
      input({ oldQuantity: 10, updatedLine: { productUomQty: 0, eventTicketId: 9 } }),
    );
    expect(kept).toEqual([101, 102, 103]);
  });

  test('the search filters on the original line, not the updated one', () => {
    // Domain uses order_line.event_ticket_id (9) while the condition reads
    // updated_line.event_ticket_id (10, truthy) and its quantity.
    expect(
      planRegistrationCancellation(
        input({
          orderLine: { eventSlotId: 7, eventTicketId: 9 },
          updatedLine: { productUomQty: 0, eventTicketId: 10 },
        }),
      ),
    ).toEqual([101, 102, 103]);
  });

  test('an unset slot matches registrations without slot', () => {
    expect(
      planRegistrationCancellation(
        input({
          oldQuantity: 2,
          orderLine: { eventSlotId: null, eventTicketId: 9 },
          updatedLine: { productUomQty: 0, eventTicketId: 9 },
          registrations: [
            {
              id: 201,
              state: 'open',
              saleOrderId: 1,
              eventSlotId: null,
              eventTicketId: 9,
              createDate: '2026-01-01 10:00:00',
            },
            {
              id: 202,
              state: 'open',
              saleOrderId: 1,
              eventSlotId: 7,
              eventTicketId: 9,
              createDate: '2026-01-02 10:00:00',
            },
          ],
        }),
      ),
    ).toEqual([201]);
  });

  test('a fractional removed quantity is truncated like a SQL limit', () => {
    expect(
      planRegistrationCancellation(
        input({ oldQuantity: 2.5, updatedLine: { productUomQty: 0.5, eventTicketId: 9 } }),
      ),
    ).toEqual([101, 102]);
  });
});
