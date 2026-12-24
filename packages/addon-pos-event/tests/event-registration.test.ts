import { describe, expect, test } from 'bun:test';

import {
  buildRegistrationPosOrderAction,
  computePosRegistrationStatus,
  hasEventRegistrationOrder,
  populateRegistrationCreationVals,
  uncomputeRegistrationRelations,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_event/models/event_registration.py
// (pinned 67611077d3ee) :15-86.

describe('_has_order and _compute_registration_status (:15-31)', () => {
  test('adds the pos order to super _has_order', () => {
    expect(hasEventRegistrationOrder(false, 4)).toBe(true);
    expect(hasEventRegistrationOrder(true, null)).toBe(true);
    expect(hasEventRegistrationOrder(false, null)).toBe(false);
  });

  test('cancelled order cancels registration and keeps sale status', () => {
    expect(
      computePosRegistrationStatus({
        posOrderId: 1,
        orderState: 'cancel',
        amountTotal: 100,
        currencyRounding: 0.01,
        saleStatus: 'to_pay',
        state: 'open',
      }),
    ).toEqual({ saleStatus: 'to_pay', state: 'cancel' });
  });

  test('zero total at currency rounding is free/open, otherwise sold/open', () => {
    const zero = computePosRegistrationStatus({
      posOrderId: 1,
      orderState: 'paid',
      amountTotal: 0.001,
      currencyRounding: 0.01,
      saleStatus: null,
      state: null,
    });
    expect(zero).toEqual({ saleStatus: 'free', state: 'open' });
    expect(
      computePosRegistrationStatus({
        posOrderId: 1,
        orderState: 'done',
        amountTotal: 0.02,
        currencyRounding: 0.01,
        saleStatus: null,
        state: null,
      }),
    ).toEqual({ saleStatus: 'sold', state: 'open' });
  });

  test('without order the event_product fallback fills missing values', () => {
    expect(
      computePosRegistrationStatus({
        posOrderId: null,
        orderState: null,
        amountTotal: 0,
        currencyRounding: 0.01,
        saleStatus: null,
        state: null,
      }),
    ).toEqual({ saleStatus: 'free', state: 'open' });
    expect(
      computePosRegistrationStatus({
        posOrderId: null,
        orderState: null,
        amountTotal: 0,
        currencyRounding: 0.01,
        saleStatus: 'sold',
        state: 'done',
      }),
    ).toEqual({ saleStatus: 'sold', state: 'done' });
  });
});

describe('populateRegistrationCreationVals (:54-63)', () => {
  const lines = new Map([
    [10, { exists: true, orderPartnerId: 77 }],
    [11, { exists: false, orderPartnerId: 88 }],
  ]);

  test('fills missing partner from an existing order line and drops falsy identity fields', () => {
    expect(
      populateRegistrationCreationVals(
        [
          {
            pos_order_line_id: 10,
            name: '',
            email: null,
            phone: '123',
            company_name: 'Acme',
          },
        ],
        lines,
      ),
    ).toEqual([
      {
        pos_order_line_id: 10,
        partner_id: 77,
        phone: '123',
        company_name: 'Acme',
      },
    ]);
  });

  test('keeps an explicit partner and only cleans entries with a pos order line', () => {
    expect(
      populateRegistrationCreationVals(
        [
          { pos_order_line_id: 10, partner_id: 5, name: '' },
          { pos_order_line_id: 11, name: '' },
          { name: '', email: '' },
        ],
        lines,
      ),
    ).toEqual([
      { pos_order_line_id: 10, partner_id: 5 },
      { pos_order_line_id: 11 },
      { name: '', email: '' },
    ]);
  });
});

describe('_load_data_relations (:77-86)', () => {
  test('forces compute false on the five relation fields without mutating input', () => {
    const relations = {
      email: { compute: 'partner_id.email', type: 'char' },
      phone: { compute: 'partner_id.phone' },
      name: { compute: 'partner_id.name' },
      company_name: { compute: 'partner_id.parent_name' },
      event_slot_id: { compute: 'event_id.slot_ids' },
      other: { compute: 'x' },
    };
    const result = uncomputeRegistrationRelations(relations);
    for (const field of ['email', 'phone', 'name', 'company_name', 'event_slot_id']) {
      expect(result[field].compute).toBe(false);
    }
    expect(result.email.type).toBe('char');
    expect(result.other.compute).toBe('x');
    expect(relations.email.compute).toBe('partner_id.email');
  });
});

describe('action_view_pos_order (:71-75)', () => {
  test('returns the form view and res_id overrides', () => {
    expect(buildRegistrationPosOrderAction(42)).toEqual({
      views: [[false, 'form']],
      res_id: 42,
    });
  });
});
