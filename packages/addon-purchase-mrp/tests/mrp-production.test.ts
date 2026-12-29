import { describe, expect, test } from 'bun:test';

import {
  computeDocumentIterateKey,
  countPurchaseOrders,
  prepareMergeOrigLinks,
  selectPurchaseOrderIds,
  type MergeOrigMove,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_mrp/models/mrp_production.py.
// Odoo cases: test_purchase_mrp_flow.py test_mo_purchase_orders_mts_else_mto
// (:1449-1478) and test_mto_component_quantity_reduction_propagation
// (:1479-1507).

const COMPONENT = 30n;

describe('selectPurchaseOrderIds (mrp_production.py:46-56)', () => {
  test('created purchase lines bring their orders', () => {
    expect(
      selectPurchaseOrderIds({
        movePurchaseLineIds: [10n],
        purchaseLines: [{ id: 10n, orderId: 100n }],
        moveRawProductIds: [COMPONENT],
        referencePurchaseLines: [],
      }),
    ).toEqual([100n]);
  });

  test('an MTSO reference line brings its order when it only shares the reference', () => {
    expect(
      selectPurchaseOrderIds({
        movePurchaseLineIds: [],
        purchaseLines: [{ id: 20n, orderId: 200n }],
        moveRawProductIds: [COMPONENT],
        referencePurchaseLines: [
          {
            id: 20n,
            orderId: 200n,
            state: 'purchase',
            productId: COMPONENT,
            hasRawMaterialProductionDest: false,
          },
        ],
      }),
    ).toEqual([200n]);
  });

  test('cancelled, other-product and production-bound lines are ignored', () => {
    const base = [
      {
        id: 20n,
        orderId: 200n,
        state: 'purchase',
        productId: COMPONENT,
        hasRawMaterialProductionDest: false,
      },
    ];
    const reference = (overrides: Partial<(typeof base)[number]> = {}) => ({
      ...base[0]!,
      ...overrides,
    });
    expect(
      selectPurchaseOrderIds({
        movePurchaseLineIds: [],
        purchaseLines: base,
        moveRawProductIds: [COMPONENT],
        referencePurchaseLines: [
          reference({ state: 'cancel' }),
          reference({ productId: 99n }),
          reference({ hasRawMaterialProductionDest: true }),
        ],
      }),
    ).toEqual([]);
  });

  test('orders reached twice are listed once, in encounter order', () => {
    expect(
      selectPurchaseOrderIds({
        movePurchaseLineIds: [10n, 11n],
        purchaseLines: [
          { id: 10n, orderId: 100n },
          { id: 11n, orderId: 100n },
        ],
        moveRawProductIds: [],
        referencePurchaseLines: [],
      }),
    ).toEqual([100n]);
  });
});

describe('computeDocumentIterateKey (mrp_production.py:40-44)', () => {
  test('a key from super() wins', () => {
    expect(computeDocumentIterateKey('move_ids', [10n])).toBe('move_ids');
  });

  test('created purchase lines become the key without one', () => {
    expect(computeDocumentIterateKey(null, [10n])).toBe('created_purchase_line_ids');
  });

  test('no key and no created lines stays empty', () => {
    expect(computeDocumentIterateKey(null, [])).toBeNull();
  });
});

describe('prepareMergeOrigLinks (mrp_production.py:58-68)', () => {
  test('created purchase line ids accumulate per BoM line as set commands', () => {
    const moves: readonly MergeOrigMove[] = [
      { bomLineId: 1n, hasMoveOrig: true, createdPurchaseLineIds: [10n, 11n] },
      { bomLineId: 1n, hasMoveOrig: true, createdPurchaseLineIds: [11n, 12n] },
      { bomLineId: 2n, hasMoveOrig: false, createdPurchaseLineIds: [13n] },
      { bomLineId: 3n, hasMoveOrig: true, createdPurchaseLineIds: [14n] },
    ];
    const result = prepareMergeOrigLinks({
      baseOrigLinks: new Map([
        [1n, { quantity: 2 }],
        [2n, {}],
      ]),
      moveRawMoves: moves,
    });
    expect(result.get(1n)).toEqual({
      quantity: 2,
      createdPurchaseLineIds: [6, 0, [10n, 11n, 12n]],
    });
    expect(result.get(2n)).toEqual({ createdPurchaseLineIds: [] });
    expect(result.get(3n)).toEqual({ createdPurchaseLineIds: [6, 0, [14n]] });
  });
});

describe('countPurchaseOrders (mrp_production.py:16-18)', () => {
  test('counts the selected orders', () => {
    expect(countPurchaseOrders([1n, 2n])).toBe(2);
    expect(countPurchaseOrders([])).toBe(0);
  });
});
