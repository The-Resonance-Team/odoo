import { describe, expect, test } from 'bun:test';

import { computeRegistrationStatus } from '../index';

// Odoo 20 source: odoo-old/addons/event_product/models/event_registration.py
// (pinned 67611077d3ee)
//   _has_order                   :13-14
//   _compute_registration_status :18-24
// event_product has no unit test for this compute; the cases are derived from
// the source. event_sale's test_compute_sale_status covers its own override.

describe('event.registration _compute_registration_status (:18-24)', () => {
  test('unset values become free and open without an order', () => {
    expect(computeRegistrationStatus([{ saleStatus: null, state: null }])).toEqual([
      { saleStatus: 'free', state: 'open' },
    ]);
  });

  test('set values are kept', () => {
    expect(computeRegistrationStatus([{ saleStatus: 'sold', state: 'done' }])).toEqual([
      { saleStatus: 'sold', state: 'done' },
    ]);
    expect(computeRegistrationStatus([{ saleStatus: 'to_pay', state: 'draft' }])).toEqual([
      { saleStatus: 'to_pay', state: 'draft' },
    ]);
  });

  test('every registration is filled independently', () => {
    expect(
      computeRegistrationStatus([
        { saleStatus: 'free', state: null },
        { saleStatus: null, state: 'cancel' },
      ]),
    ).toEqual([
      { saleStatus: 'free', state: 'open' },
      { saleStatus: 'free', state: 'cancel' },
    ]);
  });

  test('with an order the compute writes nothing', () => {
    expect(
      computeRegistrationStatus(
        [
          { saleStatus: null, state: null },
          { saleStatus: 'sold', state: 'done' },
        ],
        true,
      ),
    ).toEqual([
      { saleStatus: null, state: null },
      { saleStatus: 'sold', state: 'done' },
    ]);
  });
});
