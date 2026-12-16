// Odoo 20 source: odoo-old/addons/sale_stock/models/sale_order_line.py.
// Odoo cases: sale_stock/tests/test_sale_stock.py (returns, multistep
// deliveries, quantity updates) and test_return_order.py.
import { describe, expect, test } from 'bun:test';

import {
  classifyOutgoingIncomingMoves,
  computeCustomerLeadDeadline,
  computeProcurementDates,
  computeQtyProcurement,
  hasValuedMoveIds,
  isLineQuantityBelowDelivered,
  isReturnable,
} from '../index';

import type { SaleMoveFacts } from '../index';

const uom = (id: bigint, factor = 1) => ({ id, factor });
const internal = { usage: 'internal' };
const customer = { usage: 'customer' };
const supplier = { usage: 'supplier' };

const move = (overrides: Partial<SaleMoveFacts> & { id: bigint }): SaleMoveFacts => ({
  state: 'assigned',
  productMatches: true,
  warehouseId: 1n,
  ruleId: null,
  location: internal,
  locationDest: customer,
  forecastedLocation: null,
  toRefund: false,
  originReturnedMoveId: null,
  isDropshipped: false,
  isDropshippedReturned: false,
  isReturn: false,
  date: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

describe('classifyOutgoingIncomingMoves (_get_outgoing_incoming_moves, sale_order_line.py:318-362)', () => {
  test('a delivery to the customer is outgoing', () => {
    expect(classifyOutgoingIncomingMoves({ moves: [move({ id: 1n })] }).outgoingIds).toEqual([1n]);
  });

  test('a refund return from the customer is incoming', () => {
    // test_11_return_with_refund (test_sale_stock.py:654-684).
    const result = classifyOutgoingIncomingMoves({
      moves: [move({ id: 1n, location: customer, locationDest: internal, toRefund: true })],
    });
    expect(result.outgoingIds).toEqual([]);
    expect(result.incomingIds).toEqual([1n]);
  });

  test('a return to the customer only counts when refunded', () => {
    const notRefunded = classifyOutgoingIncomingMoves({
      moves: [move({ id: 1n, originReturnedMoveId: 9n })],
    });
    expect(notRefunded.outgoingIds).toEqual([]);
    const refunded = classifyOutgoingIncomingMoves({
      moves: [move({ id: 1n, originReturnedMoveId: 9n, toRefund: true })],
    });
    expect(refunded.outgoingIds).toEqual([1n]);
  });

  test('a dropship return that is not a shipment never goes outgoing', () => {
    const result = classifyOutgoingIncomingMoves({
      moves: [move({ id: 1n, isDropshippedReturned: true })],
    });
    expect(result.outgoingIds).toEqual([]);
  });

  test('inventory destinations and other products are ignored', () => {
    const result = classifyOutgoingIncomingMoves({
      moves: [
        move({ id: 1n, locationDest: { usage: 'inventory' } }),
        move({ id: 2n, productMatches: false }),
      ],
    });
    expect(result.outgoingIds).toEqual([]);
    expect(result.incomingIds).toEqual([]);
  });

  test('cancelled moves and moves after the accrual date are ignored', () => {
    const result = classifyOutgoingIncomingMoves({
      moves: [
        move({ id: 1n, state: 'cancel' }),
        move({ id: 2n, date: new Date('2026-02-01T00:00:00Z') }),
      ],
      accrualEntryDate: new Date('2026-01-15T00:00:00Z'),
    });
    expect(result.outgoingIds).toEqual([]);
  });

  test('non-strict follows the rule that started each chain', () => {
    const moves = [
      move({ id: 1n, ruleId: 5n, locationDest: internal, forecastedLocation: customer }),
      move({ id: 2n, ruleId: 6n, locationDest: internal, forecastedLocation: customer }),
    ];
    const result = classifyOutgoingIncomingMoves({ moves, strict: false });
    expect(result.triggeringRuleIds).toEqual([5n]);
    expect(result.outgoingIds).toEqual([1n]);
  });

  test('strict ignores the triggering rule', () => {
    const result = classifyOutgoingIncomingMoves({
      moves: [move({ id: 1n, ruleId: 5n, locationDest: internal, forecastedLocation: customer })],
    });
    expect(result.outgoingIds).toEqual([]);
  });

  test('a company-less transit source is incoming in the strict branch', () => {
    const result = classifyOutgoingIncomingMoves({
      moves: [
        move({
          id: 1n,
          location: { usage: 'transit', hasCompany: false },
          locationDest: internal,
          toRefund: true,
        }),
      ],
    });
    expect(result.incomingIds).toEqual([1n]);
  });

  test('a supplier source is incoming for the move helper', () => {
    const result = classifyOutgoingIncomingMoves({
      moves: [move({ id: 1n, location: supplier, locationDest: supplier, toRefund: true })],
    });
    expect(result.incomingIds).toEqual([1n]);
  });
});

describe('computeQtyProcurement (_get_qty_procurement, sale_order_line.py:306-316)', () => {
  test('done moves count their quantity and other moves their demand', () => {
    expect(
      computeQtyProcurement({
        outgoingMoves: [
          { state: 'done', quantity: 4, productUomQty: 6, uom: uom(1n) },
          { state: 'assigned', quantity: 0, productUomQty: 2, uom: uom(1n) },
        ],
        incomingMoves: [{ state: 'done', quantity: 1, productUomQty: 1, uom: uom(1n) }],
        lineUom: uom(1n),
        digits: 2,
      }),
    ).toBe(5);
  });

  test('the move UoM is converted to the line UoM', () => {
    expect(
      computeQtyProcurement({
        outgoingMoves: [{ state: 'assigned', quantity: 0, productUomQty: 4, uom: uom(2n, 2) }],
        incomingMoves: [],
        lineUom: uom(1n, 1),
        digits: 2,
      }),
    ).toBe(8);
  });
});

describe('computeCustomerLeadDeadline (_inverse_customer_lead, sale_order_line.py:265-269)', () => {
  test('the order date plus the lead in days', () => {
    expect(computeCustomerLeadDeadline(new Date('2026-01-01T00:00:00Z'), 3)).toEqual(
      new Date('2026-01-04T00:00:00Z'),
    );
  });
});

describe('computeProcurementDates (_prepare_procurement_values, sale_order_line.py:271-299)', () => {
  const input = {
    commitmentDate: null,
    lineExpectedDate: new Date('2026-01-10T00:00:00Z'),
    orderExpectedDate: new Date('2026-01-12T00:00:00Z'),
    pickingPolicy: 'direct',
    securityLead: 2,
  };

  test('the commitment date wins', () => {
    expect(
      computeProcurementDates({
        ...input,
        commitmentDate: new Date('2026-01-20T00:00:00Z'),
        pickingPolicy: 'one',
      }),
    ).toEqual({
      dateDeadline: new Date('2026-01-20T00:00:00Z'),
      datePlanned: new Date('2026-01-18T00:00:00Z'),
    });
  });

  test('a "one" policy uses the order expected date, otherwise the line date', () => {
    expect(computeProcurementDates({ ...input, pickingPolicy: 'one' }).dateDeadline).toEqual(
      input.orderExpectedDate,
    );
    expect(computeProcurementDates(input).dateDeadline).toEqual(input.lineExpectedDate);
  });

  test('the planned date subtracts the security lead', () => {
    expect(computeProcurementDates(input).datePlanned).toEqual(new Date('2026-01-08T00:00:00Z'));
  });

  test('a missing deadline gives no dates', () => {
    expect(
      computeProcurementDates({ ...input, orderExpectedDate: null, pickingPolicy: 'one' }),
    ).toEqual({ dateDeadline: null, datePlanned: null });
  });
});

describe('isLineQuantityBelowDelivered (_update_line_quantity, sale_order_line.py:420-427)', () => {
  test('a consu line cannot go below the delivered quantity', () => {
    expect(
      isLineQuantityBelowDelivered({
        productType: 'consu',
        maxDeliveredQty: 4,
        newProductUomQty: 3,
        digits: 2,
      }),
    ).toBe(true);
    expect(
      isLineQuantityBelowDelivered({
        productType: 'consu',
        maxDeliveredQty: 4,
        newProductUomQty: 4,
        digits: 2,
      }),
    ).toBe(false);
  });

  test('other products and undelivered lines are not checked', () => {
    expect(
      isLineQuantityBelowDelivered({
        productType: 'service',
        maxDeliveredQty: 4,
        newProductUomQty: 0,
        digits: 2,
      }),
    ).toBe(false);
    expect(
      isLineQuantityBelowDelivered({
        productType: 'consu',
        maxDeliveredQty: null,
        newProductUomQty: 0,
        digits: 2,
      }),
    ).toBe(false);
  });
});

describe('isReturnable and hasValuedMoveIds (sale_order_line.py:442-453)', () => {
  const base = {
    productType: 'consu',
    isProductLine: true,
    hasValuedMoveIds: true,
    hasComboItem: false,
  };

  test('a consumable product line with valued moves is returnable', () => {
    expect(isReturnable(base)).toBe(true);
  });

  test('a service, a note, a combo item or no valued move is not', () => {
    expect(isReturnable({ ...base, productType: 'service' })).toBe(false);
    expect(isReturnable({ ...base, isProductLine: false })).toBe(false);
    expect(isReturnable({ ...base, hasValuedMoveIds: false })).toBe(false);
    expect(isReturnable({ ...base, hasComboItem: true })).toBe(false);
  });

  test('a valued move is past draft and cancel', () => {
    expect(hasValuedMoveIds(['draft', 'cancel'])).toBe(false);
    expect(hasValuedMoveIds(['draft', 'assigned'])).toBe(true);
    expect(hasValuedMoveIds(['cancel', 'done'])).toBe(true);
  });
});
