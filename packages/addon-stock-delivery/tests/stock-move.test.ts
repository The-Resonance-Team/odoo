import { describe, expect, test } from 'bun:test';

import {
  computeAssignPickingKeys,
  computeMoveWeight,
  planNewPickingCarrierValues,
  planReturnShippingLabel,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/stock_move.py
// (pinned 67611077d3ee), lines cited per describe. The weight expectation
// mirrors test_01_delivery_stock_move (2 units of a 1 kg product weigh 2.0).

describe('computeMoveWeight (_cal_move_weight, :30-35)', () => {
  test('a positive product weight multiplies the quantity', () => {
    expect(computeMoveWeight(2, 1)).toBe(2);
    expect(computeMoveWeight(3, 2.4)).toBeCloseTo(7.2);
  });

  test('a zero or negative product weight weighs zero', () => {
    // :32-35 filtered product_id.weight > 0, the rest is set to 0
    expect(computeMoveWeight(5, 0)).toBe(0);
    expect(computeMoveWeight(5, -1)).toBe(0);
  });
});

describe('planNewPickingCarrierValues (_get_new_picking_values, :37-51)', () => {
  const base = { name: 'WH/OUT/1' };

  test('without a propagating rule the super values are kept', () => {
    // :39-40
    expect(
      planNewPickingCarrierValues({
        baseValues: base,
        anyRulePropagates: false,
        saleCarrierIds: [3n],
        previousPickingCarrierIds: [],
        previousTrackingRefs: [],
      }),
    ).toEqual(base);
  });

  test('the single sale order carrier is copied', () => {
    // test_carrier_propagation: the carrier reaches the next picking
    expect(
      planNewPickingCarrierValues({
        baseValues: base,
        anyRulePropagates: true,
        saleCarrierIds: [3n],
        previousPickingCarrierIds: [],
        previousTrackingRefs: [],
      }),
    ).toEqual({ ...base, carrier_id: 3n });
  });

  test('the single previous picking carrier overrides the sale carrier', () => {
    // :45-47 carrier changed or updated in the next step
    expect(
      planNewPickingCarrierValues({
        baseValues: base,
        anyRulePropagates: true,
        saleCarrierIds: [3n],
        previousPickingCarrierIds: [4n],
        previousTrackingRefs: [],
      }),
    ).toEqual({ ...base, carrier_id: 4n });
  });

  test('several sale or previous carriers keep no single carrier', () => {
    expect(
      planNewPickingCarrierValues({
        baseValues: base,
        anyRulePropagates: true,
        saleCarrierIds: [3n, 5n],
        previousPickingCarrierIds: [4n, 6n],
        previousTrackingRefs: [],
      }),
    ).toEqual(base);
  });

  test('the first tracking reference is copied', () => {
    // :42-43, :50-51
    expect(
      planNewPickingCarrierValues({
        baseValues: base,
        anyRulePropagates: true,
        saleCarrierIds: [],
        previousPickingCarrierIds: [],
        previousTrackingRefs: [null, '123', '456'],
      }),
    ).toEqual({ ...base, carrier_tracking_ref: '123' });
  });
});

describe('computeAssignPickingKeys (_key_assign_picking, :53-55)', () => {
  test('the carrier completes the picking key', () => {
    // :55 keys + (self.sale_line_id.order_id.carrier_id,)
    expect(computeAssignPickingKeys(['partner', 'location'], 3n)).toEqual([
      'partner',
      'location',
      3n,
    ]);
    expect(computeAssignPickingKeys(['partner'], null)).toEqual(['partner', null]);
  });
});

describe('planReturnShippingLabel (_prepare_return_data, :57-69)', () => {
  test('the portal label url is added with its access token', () => {
    expect(
      planReturnShippingLabel({
        carrierReturnsThroughPortal: true,
        hasReturnLabels: true,
        firstLabelId: 9n,
        firstLabelAccessToken: 'tok',
      }),
    ).toEqual({ shipping_label_url: '/web/content/9?access_token=tok' });
  });

  test('a missing token is an empty query value', () => {
    expect(
      planReturnShippingLabel({
        carrierReturnsThroughPortal: true,
        hasReturnLabels: true,
        firstLabelId: 9n,
        firstLabelAccessToken: null,
      }),
    ).toEqual({ shipping_label_url: '/web/content/9?access_token=' });
  });

  test('no portal return or no label adds nothing', () => {
    expect(
      planReturnShippingLabel({
        carrierReturnsThroughPortal: false,
        hasReturnLabels: true,
        firstLabelId: 9n,
        firstLabelAccessToken: 'tok',
      }),
    ).toBeNull();
    expect(
      planReturnShippingLabel({
        carrierReturnsThroughPortal: true,
        hasReturnLabels: false,
        firstLabelId: null,
        firstLabelAccessToken: null,
      }),
    ).toBeNull();
  });
});
