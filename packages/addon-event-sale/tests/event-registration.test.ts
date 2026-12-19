import { describe, expect, test } from 'bun:test';

import {
  buildSaleOrderAction,
  computeRegistrationStatus,
  computeRegistrationSummary,
  getEventRegistrationIdsFromOrder,
  hasOrder,
  synchronizeSoLineValues,
} from '../index';

import type {
  RegistrationSaleStatus,
  RegistrationStatusRecord,
  SaleOrderStatusRecord,
} from '../index';

// Odoo 20 source: odoo-old/addons/event_sale/models/event_registration.py
// (pinned 67611077d3ee) and event_product/models/event_registration.py.
// Odoo cases: odoo-old/addons/event_sale/tests/test_event_sale.py
//   test_event_sale_free_no_saleorder, test_compute_sale_status,
//   test_cancel_and_draft_so, test_registration_state_on_so_confirmation.

const reg = (
  id: bigint,
  saleOrderId: bigint | null,
  state: RegistrationStatusRecord['state'] = null,
  saleStatus: RegistrationSaleStatus | null = null,
): RegistrationStatusRecord => ({ id, saleOrderId, state, saleStatus });

const order = (
  id: bigint,
  state: string,
  amountTotal: number,
  currencyRounding = 0.01,
): SaleOrderStatusRecord => ({ id, state, amountTotal, currencyRounding });

describe('computeRegistrationStatus (:26-47)', () => {
  test('a paid line on an unconfirmed order is to pay and stays draft', () => {
    expect(computeRegistrationStatus([reg(1n, 10n)], [order(10n, 'draft', 100)]).get(1n)).toEqual({
      state: 'draft',
      saleStatus: 'to_pay',
    });
  });

  test('a paid line on a confirmed order is sold and opens', () => {
    expect(
      computeRegistrationStatus([reg(1n, 10n, 'draft')], [order(10n, 'sale', 100)]).get(1n),
    ).toEqual({ state: 'open', saleStatus: 'sold' });
  });

  test('a zero order total frees the registration', () => {
    // test_compute_sale_status: amount_total = 0.0 -> 'free'.
    expect(
      computeRegistrationStatus([reg(1n, 10n, 'draft')], [order(10n, 'sale', 0)]).get(1n),
    ).toEqual({ state: 'open', saleStatus: 'free' });
    // float_is_zero rounds: 0.004 is zero at a 0.01 rounding, 0.01 is not.
    expect(
      computeRegistrationStatus([reg(1n, 10n)], [order(10n, 'draft', 0.004)]).get(1n)?.saleStatus,
    ).toBe('free');
    expect(
      computeRegistrationStatus([reg(1n, 10n)], [order(10n, 'draft', 0.01)]).get(1n)?.saleStatus,
    ).toBe('to_pay');
  });

  test('a cancelled order cancels its registrations', () => {
    // test_cancel_and_draft_so: state 'cancel', then a new registration on the
    // re-confirmed order.
    expect(
      computeRegistrationStatus([reg(1n, 10n, 'draft')], [order(10n, 'cancel', 100)]).get(1n),
    ).toEqual({ state: 'cancel', saleStatus: 'to_pay' });
    // A cancelled line on a free order stays cancelled.
    expect(
      computeRegistrationStatus([reg(1n, 10n, 'cancel')], [order(10n, 'sale', 0)]).get(1n),
    ).toEqual({ state: 'cancel', saleStatus: 'free' });
  });

  test('without any order the defaults are free and open', () => {
    // test_event_sale_free_no_saleorder.
    expect(computeRegistrationStatus([reg(1n, null)], []).get(1n)).toEqual({
      state: 'open',
      saleStatus: 'free',
    });
  });

  test('a registration without order next to an ordered one gets the defaults', () => {
    const result = computeRegistrationStatus(
      [reg(1n, 10n, 'draft'), reg(2n, null)],
      [order(10n, 'sale', 100)],
    );
    expect(result.get(1n)).toEqual({ state: 'open', saleStatus: 'sold' });
    expect(result.get(2n)).toEqual({ state: 'open', saleStatus: 'free' });
  });

  test('the test_compute_sale_status sequence', () => {
    const registration = reg(1n, 10n, 'draft');
    expect(
      computeRegistrationStatus([registration], [order(10n, 'draft', 100)]).get(1n)?.saleStatus,
    ).toBe('to_pay');
    expect(
      computeRegistrationStatus([registration], [order(10n, 'draft', 0)]).get(1n)?.saleStatus,
    ).toBe('free');
    expect(
      computeRegistrationStatus([registration], [order(10n, 'draft', 0.01)]).get(1n)?.saleStatus,
    ).toBe('to_pay');
    expect(
      computeRegistrationStatus([registration], [order(10n, 'sale', 0.01)]).get(1n)?.saleStatus,
    ).toBe('sold');
  });

  test('an unknown sale order is a programming error', () => {
    expect(() => computeRegistrationStatus([reg(1n, 99n)], [])).toThrow();
  });
});

describe('synchronizeSoLineValues (:116-127)', () => {
  const line = {
    id: 8n,
    eventId: 3n,
    eventSlotId: 4n,
    eventTicketId: 5n,
    orderId: 6n,
    orderPartnerId: 7n,
  };

  test('the sale order line values', () => {
    expect(synchronizeSoLineValues(line, { isPublic: false, partnerId: 7n })).toEqual({
      partnerId: 7n,
      eventId: 3n,
      eventSlotId: 4n,
      eventTicketId: 5n,
      saleOrderId: 6n,
      saleOrderLineId: 8n,
    });
  });

  test('a public user keeps an empty partner unless already the order partner', () => {
    expect(synchronizeSoLineValues(line, { isPublic: true, partnerId: 7n }).partnerId).toBeNull();
    expect(synchronizeSoLineValues(line, { isPublic: true, partnerId: 9n }).partnerId).toBe(7n);
    expect(synchronizeSoLineValues(line, { isPublic: false, partnerId: 9n }).partnerId).toBe(7n);
  });

  test('no line gives no values', () => {
    expect(synchronizeSoLineValues(null, { isPublic: false, partnerId: 7n })).toEqual({});
  });
});

describe('computeRegistrationSummary (:156-163)', () => {
  const labels: Record<RegistrationSaleStatus, string> = {
    to_pay: 'Not Sold',
    sold: 'Sold',
    free: 'Free',
  };

  test('the sale status, its label and the to-pay flag', () => {
    expect(
      computeRegistrationSummary({ id: 1n }, { saleStatus: 'to_pay', saleStatusLabels: labels }),
    ).toEqual({
      id: 1n,
      sale_status: 'to_pay',
      sale_status_value: 'Not Sold',
      has_to_pay: true,
    });
    expect(
      computeRegistrationSummary({}, { saleStatus: 'free', saleStatusLabels: labels }),
    ).toEqual({
      sale_status: 'free',
      sale_status_value: 'Free',
      has_to_pay: false,
    });
  });

  test('an unset status keeps a null label', () => {
    expect(computeRegistrationSummary({}, { saleStatus: null, saleStatusLabels: labels })).toEqual({
      sale_status: null,
      sale_status_value: null,
      has_to_pay: false,
    });
  });
});

describe('getEventRegistrationIdsFromOrder (:165-169)', () => {
  test('only the lines of this event', () => {
    const lines = [
      { eventId: 3n, registrationIds: [1n, 2n] },
      { eventId: 4n, registrationIds: [9n] },
      { eventId: 3n, registrationIds: [5n] },
    ];
    expect(getEventRegistrationIdsFromOrder(lines, 3n)).toEqual([1n, 2n, 5n]);
    expect(getEventRegistrationIdsFromOrder(lines, 4n)).toEqual([9n]);
    expect(getEventRegistrationIdsFromOrder(lines, 6n)).toEqual([]);
  });
});

describe('action builders and helpers', () => {
  test('action_view_sale_order (:73-77) opens the form', () => {
    expect(buildSaleOrderAction({ type: 'ir.actions.act_window', name: 'Orders' }, 42n)).toEqual({
      type: 'ir.actions.act_window',
      name: 'Orders',
      views: [[false, 'form']],
      res_id: 42n,
    });
  });

  test('_has_order (:22-23) is the base answer or a linked order', () => {
    expect(hasOrder(false, [null, null])).toBe(false);
    expect(hasOrder(false, [null, 5n])).toBe(true);
    expect(hasOrder(true, [null])).toBe(true);
  });
});
