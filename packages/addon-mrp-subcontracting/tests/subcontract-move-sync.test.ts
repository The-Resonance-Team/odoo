import { describe, expect, test } from 'bun:test';

import { planTrackedSync, planUntrackedSync } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/stock_move.py.

describe('subcontracting production sync', () => {
  // _sync_subcontracting_productions, stock_move.py:220-232.
  test('the untracked quantity drives the production quantity', () => {
    const uomEqual = (left: number, right: number) => left === right;
    expect(
      planUntrackedSync({ quantity: 5, productUomQty: 10, productions: [], uomEqual }),
    ).toBeNull();
    expect(
      planUntrackedSync({
        quantity: 5,
        productUomQty: 10,
        productions: [{ id: 1n, productQty: 5, lotId: null }],
        uomEqual,
      }),
    ).toEqual({ quantityChanges: [], assignProductionIds: [] });
    expect(
      planUntrackedSync({
        quantity: 4,
        productUomQty: 10,
        productions: [{ id: 1n, productQty: 5, lotId: null }],
        uomEqual,
      }),
    ).toEqual({
      quantityChanges: [{ productionId: 1n, productQty: 4 }],
      assignProductionIds: [1n],
    });
    // A zero done quantity falls back to the demand.
    expect(
      planUntrackedSync({
        quantity: 0,
        productUomQty: 10,
        productions: [{ id: 1n, productQty: 5, lotId: null }],
        uomEqual,
      })?.quantityChanges,
    ).toEqual([{ productionId: 1n, productQty: 10 }]);
  });

  // _sync_subcontracting_productions, stock_move.py:233-268.
  test('tracked move lines reconcile one production per lot', () => {
    const plan = planTrackedSync({
      productions: [
        { id: 1n, productQty: 2, lotId: 10n },
        { id: 2n, productQty: 1, lotId: 20n },
      ],
      moveLines: [
        { lotId: 10n, quantityProductUom: 1 },
        { lotId: 20n, quantityProductUom: 1 },
        { lotId: 10n, quantityProductUom: 2 },
        { lotId: 30n, quantityProductUom: 4 },
      ],
      uomEqual: (left, right) => left === right,
    });
    expect(plan?.quantityByLot).toEqual([
      { lotId: 10n, quantity: 3 },
      { lotId: 20n, quantity: 1 },
      { lotId: 30n, quantity: 4 },
    ]);
    expect(plan?.quantityChanges).toEqual([{ productionId: 1n, productQty: 3 }]);
    expect(plan?.productionsToCreate).toEqual([{ lotId: 30n, quantity: 4 }]);
    expect(plan?.splitProductionId).toBe(1n);
    expect(plan?.splitQuantities).toEqual([2, 4]);
    expect(plan?.newProductionLotIds).toEqual([30n]);
    expect(plan?.assignProductionIds).toEqual([1n]);
    expect(plan?.assignAfterCreate).toBe(true);
  });

  test('orphan productions are removed but one lotless production stays open', () => {
    const plan = planTrackedSync({
      productions: [
        { id: 1n, productQty: 1, lotId: 10n },
        { id: 2n, productQty: 1, lotId: 20n },
      ],
      moveLines: [],
      uomEqual: (left, right) => left === right,
    });
    expect(plan?.productionsToDelete).toEqual([1n]);
    expect(plan?.productionToKeepLotless).toBe(2n);
    expect(plan?.splitProductionId).toBeNull();
  });

  test('an orphan production is deleted when another one still carries a lot', () => {
    const plan = planTrackedSync({
      productions: [
        { id: 1n, productQty: 1, lotId: 10n },
        { id: 2n, productQty: 1, lotId: 20n },
      ],
      moveLines: [{ lotId: 20n, quantityProductUom: 1 }],
      uomEqual: (left, right) => left === right,
    });
    expect(plan?.productionsToDelete).toEqual([1n]);
    expect(plan?.productionToKeepLotless).toBeNull();
  });

  test('a lotless move line keeps the lotless production', () => {
    const plan = planTrackedSync({
      productions: [{ id: 1n, productQty: 1, lotId: null }],
      moveLines: [{ lotId: null, quantityProductUom: 1 }],
      uomEqual: (left, right) => left === right,
    });
    expect(plan?.productionsToDelete).toEqual([]);
    expect(plan?.productionToKeepLotless).toBeNull();
  });
});
