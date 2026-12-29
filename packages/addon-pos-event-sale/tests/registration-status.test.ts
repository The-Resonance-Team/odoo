import { describe, expect, test } from 'bun:test';

import { computePosRegistrationStatus, POS_PAID_ORDER_STATES } from '../index';

// Odoo 20 source: odoo-old/addons/pos_event_sale/models/event_registration.py
//   _compute_registration_status :17-26.
// Odoo case: addons/pos_event_sale/tests/test_frontend.py
//   test_sale_status_event_in_pos :84-179.

const status = (posOrderState: string, amountTotal = 100, currencyRounding = 0.01) =>
  computePosRegistrationStatus({ posOrderState, amountTotal, currencyRounding });

describe('computePosRegistrationStatus (_compute_registration_status, :17-26)', () => {
  test('a paid order is sold and open', () => {
    // :18-20; test_sale_status_event_in_pos asserts 'sold' for the paid order.
    expect(status('paid')).toEqual({ saleStatus: 'sold', state: 'open' });
  });

  test('done and invoiced orders are sold too', () => {
    // :18 lists all three states.
    expect(POS_PAID_ORDER_STATES).toEqual(['paid', 'done', 'invoiced']);
    expect(status('done')).toEqual({ saleStatus: 'sold', state: 'open' });
    expect(status('invoiced')).toEqual({ saleStatus: 'sold', state: 'open' });
  });

  test('an unpaid order is to_pay and draft', () => {
    // :24-26; test_sale_status_event_in_pos asserts 'to_pay' for the draft order.
    expect(status('draft')).toEqual({ saleStatus: 'to_pay', state: 'draft' });
  });

  test('a zero total is free and open', () => {
    // :21-23 float_is_zero(amount_total, currency rounding).
    expect(status('draft', 0)).toEqual({ saleStatus: 'free', state: 'open' });
  });

  test('an amount below the currency rounding is zero', () => {
    // :21 float_is_zero rounds at the currency rounding.
    expect(status('draft', 0.004, 0.01)).toEqual({ saleStatus: 'free', state: 'open' });
    expect(status('draft', 0.005, 0.01)).toEqual({ saleStatus: 'to_pay', state: 'draft' });
  });

  test('a cancelled order falls through to the amount branches', () => {
    // :18-26 has no cancel branch; pos_event's super() owns the cancel state.
    expect(status('cancel')).toEqual({ saleStatus: 'to_pay', state: 'draft' });
    expect(status('cancel', 0)).toEqual({ saleStatus: 'free', state: 'open' });
  });
});
