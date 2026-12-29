import { describe, expect, test } from 'bun:test';

import {
  findReinvoiceOrderBlocker,
  prepareReinvoicingSaleLines,
  reinvoiceOrderErrorMessage,
  resolveLastSaleLineSequence,
  selectReinvoicableMoves,
  shouldReinvoicePicking,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_project_stock/models/stock_picking.py
//   button_validate :10-61
// Odoo case: tests/test_reinvoice.py:47-86 (test_picking_reinvoicing).

const moves = [
  {
    reinvoicePolicy: 'cost',
    reference: 'WH/OUT/0001',
    productId: 31n,
    uomQty: 3,
    qty: 3,
    price: 100,
  },
  {
    reinvoicePolicy: 'sales_price',
    reference: 'WH/OUT/0001',
    productId: 32n,
    uomQty: 5,
    qty: 5,
    price: 500,
  },
  { reinvoicePolicy: 'no', reference: 'WH/OUT/0001', productId: 33n, uomQty: 2, qty: 2, price: 0 },
];

describe('reinvoicable move filter (button_validate, :20)', () => {
  test('selects only moves at cost or sales_price', () => {
    expect(selectReinvoicableMoves(moves).map((move) => move.productId)).toEqual([31n, 32n]);
  });

  test('requires a project, a reinvoiced sale order, analytic costs and moves', () => {
    const context = {
      projectId: 7n,
      reinvoicedSaleOrderId: 5n,
      pickingTypeAnalyticCosts: true,
    };
    expect(shouldReinvoicePicking(context, moves)).toBe(true);
    expect(shouldReinvoicePicking({ ...context, projectId: false }, moves)).toBe(false);
    expect(shouldReinvoicePicking({ ...context, reinvoicedSaleOrderId: false }, moves)).toBe(false);
    expect(shouldReinvoicePicking({ ...context, pickingTypeAnalyticCosts: false }, moves)).toBe(
      false,
    );
    expect(shouldReinvoicePicking(context, [{ reinvoicePolicy: 'no' }])).toBe(false);
  });
});

describe('findReinvoiceOrderBlocker and messages (button_validate, :23-45)', () => {
  test('draft, sent, cancel and locked are blockers in Odoo order', () => {
    expect(findReinvoiceOrderBlocker({ state: 'draft', locked: false })).toBe('not_validated');
    expect(findReinvoiceOrderBlocker({ state: 'sent', locked: false })).toBe('not_validated');
    expect(findReinvoiceOrderBlocker({ state: 'cancel', locked: false })).toBe('cancelled');
    expect(findReinvoiceOrderBlocker({ state: 'cancel', locked: true })).toBe('cancelled');
    expect(findReinvoiceOrderBlocker({ state: 'sale', locked: true })).toBe('locked');
    expect(findReinvoiceOrderBlocker({ state: 'sale', locked: false })).toBeNull();
  });

  test('returns Odoo English UserError messages', () => {
    expect(reinvoiceOrderErrorMessage('not_validated', 'SO001', 'Project')).toBe(
      'The Sales Order SO001 linked to the Project Project must be validated before validating the stock picking.',
    );
    expect(reinvoiceOrderErrorMessage('cancelled', 'SO001', 'Project')).toBe(
      'The Sales Order SO001 linked to the Project Project is cancelled. You cannot validate a stock picking on a cancelled Sales Order.',
    );
    expect(reinvoiceOrderErrorMessage('locked', 'SO001', 'Project')).toBe(
      'The Sales Order SO001 linked to the Project Project is currently locked. You cannot validate a stock picking on a locked Sales Order. Please create a new SO linked to this Project.',
    );
  });
});

describe('sale line creation values (button_validate, :47-61)', () => {
  test('default sequence is 100 when the order has no lines', () => {
    expect(resolveLastSaleLineSequence([])).toBe(100);
    expect(resolveLastSaleLineSequence([310])).toBe(310);
  });

  test('Odoo test_picking_reinvoicing: two lines at cost and sales price', () => {
    const lines = prepareReinvoicingSaleLines({
      orderId: 5n,
      lastSaleLineSequences: [],
      moves: [
        {
          reference: 'WH/OUT/0001',
          priceUnit: 100.0,
          taxIds: [],
          productId: 31n,
          productUomQty: 3,
          quantity: 3,
        },
        {
          reference: 'WH/OUT/0001',
          priceUnit: 500.0,
          taxIds: [],
          productId: 32n,
          productUomQty: 5,
          quantity: 5,
        },
      ],
    });

    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({
      order_id: 5n,
      price_unit: 100.0,
      product_id: 31n,
      product_uom_qty: 3,
      qty_delivered: 3,
      sequence: 100,
    });
    expect(lines[1]).toMatchObject({
      order_id: 5n,
      price_unit: 500.0,
      product_id: 32n,
      product_uom_qty: 5,
      qty_delivered: 5,
      sequence: 101,
    });
  });

  test('continues numbering from the last sale line', () => {
    const lines = prepareReinvoicingSaleLines({
      orderId: 5n,
      lastSaleLineSequences: [310],
      moves: [
        {
          reference: 'WH/OUT/0002',
          priceUnit: 1,
          taxIds: [2n],
          productId: 31n,
          productUomQty: 1,
          quantity: 1,
        },
        {
          reference: 'WH/OUT/0002',
          priceUnit: 2,
          taxIds: [],
          productId: 32n,
          productUomQty: 1,
          quantity: 1,
        },
      ],
    });
    expect(lines.map((line) => line.sequence)).toEqual([310, 311]);
  });
});
