import { describe, expect, test } from 'bun:test';

import {
  computeShowShipButton,
  filterProtectedFields,
  planDeliveryLineCreate,
  planSetDeliveryLineCarrier,
  resolveProcurementRoutes,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_delivery/models/sale_order.py
// (pinned 67611077d3ee), lines cited per describe. The delivery-cost scenario
// mirrors test_delivery_cost.py (the real-cost delivery line starts at 0).

describe('computeShowShipButton (_compute_show_ship_button, :9-10)', () => {
  test('stock always hides the ship button', () => {
    expect(computeShowShipButton()).toBe(false);
  });
});

describe('planSetDeliveryLineCarrier (set_delivery_line, :12-22)', () => {
  const pickings = [
    { pickingId: 1n, state: 'assigned', hasOriginReturnedMove: false },
    { pickingId: 2n, state: 'done', hasOriginReturnedMove: false },
    { pickingId: 3n, state: 'cancel', hasOriginReturnedMove: false },
    { pickingId: 4n, state: 'assigned', hasOriginReturnedMove: true },
  ];

  test('only open non-return pickings get the carrier', () => {
    // :18-22 state not in (done, cancel), no origin returned move
    expect(planSetDeliveryLineCarrier({ orderState: 'sale', pickings, carrierId: 9n })).toEqual({
      pickingIds: [1n],
      carrierId: 9n,
    });
  });

  test('an unconfirmed order is left alone', () => {
    // :15-16 if order.state != 'sale': continue
    expect(planSetDeliveryLineCarrier({ orderState: 'draft', pickings, carrierId: 9n })).toBeNull();
  });
});

describe('planDeliveryLineCreate (_create_delivery_line, :24-41)', () => {
  const baseValues = { price_unit: 10, name: 'Delivery Charges' };
  const formatter = (baseName: string, cost: string) => `${baseName} (Estimated Cost: ${cost})`;

  test('a real-cost carrier creates the line at zero with the estimated cost', () => {
    // test_delivery_real_cost: "The invoicing policy of the carrier is set to
    // 'real cost' and that cost is not yet known, hence the 0 value"
    expect(
      planDeliveryLineCreate({
        invoicePolicy: 'real',
        baseValues,
        formattedCost: '$40.00',
        formatEstimatedCostName: formatter,
      }),
    ).toEqual({ price_unit: 0, name: 'Delivery Charges (Estimated Cost: $40.00)' });
  });

  test('another policy keeps the super values', () => {
    expect(
      planDeliveryLineCreate({
        invoicePolicy: 'order',
        baseValues,
        formattedCost: '$40.00',
        formatEstimatedCostName: formatter,
      }),
    ).toEqual(baseValues);
  });
});

describe('resolveProcurementRoutes (_prepare_procurement_values, :46-50)', () => {
  test('the sale line routes win over the carrier routes', () => {
    // test_route_based_on_carrier_delivery: route on the line is first priority
    expect(resolveProcurementRoutes([1n], [2n])).toEqual([1n]);
  });

  test('without line routes the carrier routes fill in', () => {
    expect(resolveProcurementRoutes([], [2n])).toEqual([2n]);
    expect(resolveProcurementRoutes(null, [2n])).toEqual([2n]);
  });
});

describe('filterProtectedFields (_get_protected_fields, :52-57)', () => {
  const fields = ['price_unit', 'name', 'product_id'];

  test('the delivery cost update context frees price and name on delivery lines', () => {
    // test_delivery_real_cost_locked_so: the write goes through the lock
    expect(
      filterProtectedFields(fields, { allowDeliveryCostUpdate: true, allDelivery: true }),
    ).toEqual(['product_id']);
  });

  test('without the context or with other lines they stay protected', () => {
    expect(
      filterProtectedFields(fields, { allowDeliveryCostUpdate: false, allDelivery: true }),
    ).toEqual(fields);
    expect(
      filterProtectedFields(fields, { allowDeliveryCostUpdate: true, allDelivery: false }),
    ).toEqual(fields);
  });
});
