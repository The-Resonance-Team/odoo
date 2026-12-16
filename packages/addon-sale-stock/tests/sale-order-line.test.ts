// Odoo 20 source: odoo-old/addons/sale_stock/models/sale_order_line.py.
// Odoo cases: sale_stock/tests/test_sale_stock.py (delivered quantities,
// invoicing, routes) and test_sale_stock_multi_warehouse.py.
import { describe, expect, test } from 'bun:test';

import {
  computeIsMto,
  computeLineWarehouseId,
  computeProductUpdatable,
  computeQtyDelivered,
  computeQtyToDeliver,
  computeSaleLineForecast,
  computeSaleLineInvoiceStatus,
} from '../index';

const uom = (id: bigint) => ({ id, factor: 1 });

describe('computeLineWarehouseId (_compute_warehouse_id, sale_order_line.py:27-47)', () => {
  test('without routes the order warehouse is kept', () => {
    expect(computeLineWarehouseId({ orderWarehouseId: 7n, routeIds: [], rules: [] })).toBe(7n);
  });

  test('the first rule in route sequence order wins', () => {
    expect(
      computeLineWarehouseId({
        orderWarehouseId: 7n,
        routeIds: [1n],
        rules: [
          { routeSequence: 2, sequence: 1, locationSrcWarehouseId: 9n },
          { routeSequence: 1, sequence: 5, locationSrcWarehouseId: 8n },
        ],
      }),
    ).toBe(8n);
  });

  test('rules pulling from the order warehouse are preferred over another warehouse', () => {
    // test_sale_line_route_overrides_product_routes (test_sale_stock.py:2549).
    expect(
      computeLineWarehouseId({
        orderWarehouseId: 7n,
        routeIds: [1n],
        rules: [
          { routeSequence: 1, sequence: 1, locationSrcWarehouseId: 9n },
          { routeSequence: 1, sequence: 2, locationSrcWarehouseId: 7n },
          { routeSequence: 1, sequence: 3, locationSrcWarehouseId: null },
        ],
      }),
    ).toBe(7n);
  });

  test('a rule without source warehouse gives no warehouse', () => {
    expect(
      computeLineWarehouseId({
        orderWarehouseId: 7n,
        routeIds: [1n],
        rules: [{ routeSequence: 1, sequence: 1, locationSrcWarehouseId: null }],
      }),
    ).toBeNull();
  });
});

describe('computeQtyToDeliver (_compute_qty_to_deliver, sale_order_line.py:49-59)', () => {
  const base = {
    state: 'sale',
    isStorable: true,
    hasProductUom: true,
    productUomQty: 5,
    qtyDelivered: 2,
    moveStates: ['assigned'],
  };

  test('the remaining quantity shows the widget on a confirmed line', () => {
    expect(computeQtyToDeliver(base)).toEqual({ qtyToDeliver: 3, displayQtyWidget: true });
  });

  test('every move done or cancelled hides the widget on a confirmed line', () => {
    expect(computeQtyToDeliver({ ...base, moveStates: ['done', 'cancel'] })).toEqual({
      qtyToDeliver: 3,
      displayQtyWidget: false,
    });
  });

  test('a draft line with settled moves still shows the widget', () => {
    expect(
      computeQtyToDeliver({ ...base, state: 'draft', moveStates: ['done'] }).displayQtyWidget,
    ).toBe(true);
  });

  test('non-storable, no UoM, no remaining quantity or another state hide it', () => {
    expect(computeQtyToDeliver({ ...base, isStorable: false }).displayQtyWidget).toBe(false);
    expect(computeQtyToDeliver({ ...base, hasProductUom: false }).displayQtyWidget).toBe(false);
    expect(computeQtyToDeliver({ ...base, productUomQty: 2 }).displayQtyWidget).toBe(false);
    expect(computeQtyToDeliver({ ...base, state: 'done' }).displayQtyWidget).toBe(false);
  });
});

describe('computeSaleLineForecast (_compute_qty_at_date, sale_order_line.py:73-150)', () => {
  const product = { uomId: 2n };
  const productUom = { id: 2n, factor: 1 };
  const lineUom = { id: 2n, factor: 1 };
  const move = {
    state: 'assigned',
    productMatches: true,
    quantity: 4,
    uom: uom(2n),
    forecastAvailability: 3,
    forecastExpectedDate: new Date('2026-02-01T00:00:00Z'),
  };

  test('the latest expected date and the summed quantities', () => {
    expect(
      computeSaleLineForecast({
        product,
        productUom,
        lineUom,
        moves: [move, { ...move, forecastExpectedDate: new Date('2026-02-03T00:00:00Z') }],
        scheduledDate: null,
        digits: 2,
      }),
    ).toEqual({
      forecastExpectedDate: new Date('2026-02-03T00:00:00Z'),
      qtyAvailableToday: 8,
      freeQtyToday: 6,
      scheduledDate: null,
    });
  });

  test('cancelled, done and other-product moves are ignored', () => {
    expect(
      computeSaleLineForecast({
        product,
        productUom,
        lineUom,
        moves: [
          { ...move, state: 'cancel' },
          { ...move, state: 'done' },
          { ...move, productMatches: false },
        ],
        scheduledDate: null,
        digits: 2,
      }),
    ).toEqual({
      forecastExpectedDate: null,
      qtyAvailableToday: 0,
      freeQtyToday: 0,
      scheduledDate: null,
    });
  });

  test('a different line UoM converts the forecast availability', () => {
    expect(
      computeSaleLineForecast({
        product,
        productUom: { id: 2n, factor: 1 },
        lineUom: { id: 3n, factor: 2 },
        moves: [move],
        scheduledDate: new Date('2026-02-05T00:00:00Z'),
        digits: 2,
      }),
    ).toEqual({
      forecastExpectedDate: new Date('2026-02-01T00:00:00Z'),
      qtyAvailableToday: 2,
      freeQtyToday: 1.5,
      scheduledDate: new Date('2026-02-05T00:00:00Z'),
    });
  });
});

describe('computeIsMto (_compute_is_mto, sale_order_line.py:152-176)', () => {
  const base = {
    displayQtyWidget: true,
    lineRouteIds: [] as bigint[],
    productRouteIds: [1n],
    categoryTotalRouteIds: [2n],
    mtoRouteId: 2n,
  };

  test('the product and category routes are used without line routes', () => {
    expect(computeIsMto(base)).toBe(true);
  });

  test('line routes win over product routes', () => {
    // test_sale_line_route_overrides_product_routes (test_sale_stock.py:2549).
    expect(computeIsMto({ ...base, lineRouteIds: [3n] })).toBe(false);
  });

  test('no widget or no MTO route means not MTO', () => {
    expect(computeIsMto({ ...base, displayQtyWidget: false })).toBe(false);
    expect(computeIsMto({ ...base, mtoRouteId: null })).toBe(false);
  });
});

describe('computeQtyDelivered (_prepare_qty_delivered, sale_order_line.py:185-210)', () => {
  const lineUom = uom(1n);
  const move = {
    state: 'done',
    quantity: 3,
    uom: uom(1n),
    hasOriginReturnedMove: false,
    locationIsOutgoing: false,
    pickingHasReturn: false,
  };
  const base = {
    qtyDeliveredMethod: 'stock_move',
    lineUom,
    digits: 2,
    productUomQty: 5,
    outgoingMoves: [] as (typeof move)[],
    incomingMoves: [] as (typeof move)[],
    baseQty: 1,
  };

  test('done outgoing moves add and done incoming moves subtract', () => {
    expect(
      computeQtyDelivered({
        ...base,
        outgoingMoves: [move],
        incomingMoves: [{ ...move, quantity: 1, pickingHasReturn: true }],
      }),
    ).toBe(3);
  });

  test('non-done moves are ignored', () => {
    expect(
      computeQtyDelivered({
        ...base,
        outgoingMoves: [{ ...move, state: 'assigned' }],
        incomingMoves: [{ ...move, state: 'assigned' }],
      }),
    ).toBe(1);
  });

  test('an unlinked non-return incoming move is skipped for a positive ordered qty', () => {
    expect(computeQtyDelivered({ ...base, incomingMoves: [move] })).toBe(1);
    expect(
      computeQtyDelivered({ ...base, incomingMoves: [{ ...move, pickingHasReturn: true }] }),
    ).toBe(-2);
    expect(
      computeQtyDelivered({ ...base, incomingMoves: [{ ...move, locationIsOutgoing: true }] }),
    ).toBe(-2);
    expect(computeQtyDelivered({ ...base, productUomQty: 0, incomingMoves: [move] })).toBe(-2);
  });

  test('another method keeps the super() quantity', () => {
    expect(
      computeQtyDelivered({ ...base, qtyDeliveredMethod: 'manual', outgoingMoves: [move] }),
    ).toBe(1);
  });
});

describe('computeSaleLineInvoiceStatus (_compute_invoice_status, sale_order_line.py:212-238)', () => {
  const base = {
    state: 'sale',
    invoiceStatus: 'no' as const,
    productType: 'consu',
    invoicePolicy: 'delivery',
    moveStates: ['done', 'cancel'],
    qtyDelivered: 0.5,
    digits: 2,
  };

  test('a settled partially delivered line becomes invoiced', () => {
    // test_03_sale_stock_delivery_partial (test_sale_stock.py:243-289).
    expect(computeSaleLineInvoiceStatus(base)).toBe('invoiced');
  });

  test('a pending move, a zero delivered qty or another policy keeps the status', () => {
    expect(computeSaleLineInvoiceStatus({ ...base, moveStates: ['done', 'assigned'] })).toBe('no');
    expect(computeSaleLineInvoiceStatus({ ...base, qtyDelivered: 0 })).toBe('no');
    expect(computeSaleLineInvoiceStatus({ ...base, invoicePolicy: 'order' })).toBe('no');
    expect(computeSaleLineInvoiceStatus({ ...base, productType: 'service' })).toBe('no');
  });

  test('an already invoiced line is not downgraded', () => {
    expect(computeSaleLineInvoiceStatus({ ...base, invoiceStatus: 'invoiced' })).toBe('invoiced');
    expect(computeSaleLineInvoiceStatus({ ...base, invoiceStatus: 'to invoice' })).toBe(
      'to invoice',
    );
  });
});

describe('computeProductUpdatable (_compute_product_updatable, sale_order_line.py:259-263)', () => {
  test('a non-cancelled move freezes the product', () => {
    expect(computeProductUpdatable(true, true)).toBe(false);
    expect(computeProductUpdatable(false, true)).toBe(true);
    expect(computeProductUpdatable(false, false)).toBe(false);
  });
});
