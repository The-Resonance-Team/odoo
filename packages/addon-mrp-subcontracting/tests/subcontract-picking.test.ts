import { describe, expect, test } from 'bun:test';

import {
  anySubcontractMoveShowsDetails,
  computeSubcontractLocationDest,
  getSubcontractMoConfirmationCtx,
  isSubcontractPicking,
  pickWarehouse,
  planSubcontractProduce,
  prepareReturnMoveDefaults,
  prepareReturnPickingDefaults,
  prepareSubcontractMoVals,
  shouldHideLotsText,
} from '../index';
import type { SubcontractProduceDetail } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/stock_picking.py.

describe('subcontract picking computes', () => {
  // _compute_show_subcontracting_details_visible, stock_picking.py:22-26.
  test('the details button shows when any move shows it', () => {
    expect(anySubcontractMoveShowsDetails([false, true])).toBe(true);
    expect(anySubcontractMoveShowsDetails([false])).toBe(false);
    expect(anySubcontractMoveShowsDetails([])).toBe(false);
  });

  // _compute_location_dest_id, stock_picking.py:28-38.
  test('a resupply transfer is destined to the partner subcontracting location', () => {
    const base = {
      pickingTypeId: 3n,
      resupplyTypeId: 3n,
      partnerSubcontractorLocationId: 7n,
      baseLocationDestId: 9n,
    };
    expect(computeSubcontractLocationDest(base)).toBe(7n);
    expect(computeSubcontractLocationDest({ ...base, pickingTypeId: 4n })).toBe(9n);
    expect(computeSubcontractLocationDest({ ...base, partnerSubcontractorLocationId: null })).toBe(
      9n,
    );
    expect(computeSubcontractLocationDest({ ...base, resupplyTypeId: null })).toBe(9n);
  });

  // _compute_show_lots_text, stock_picking.py:40-45.
  test('tracked subcontract moves hide the lot text', () => {
    expect(shouldHideLotsText(true, [{ isSubcontract: true, tracking: 'serial' }])).toBe(false);
    expect(shouldHideLotsText(true, [{ isSubcontract: false, tracking: 'serial' }])).toBe(true);
    expect(shouldHideLotsText(false, [{ isSubcontract: true, tracking: 'none' }])).toBe(false);
  });
});

describe('subcontract returns', () => {
  // _prepare_return_move_default_values, stock_picking.py:47-52.
  test('a returned subcontract move targets the subcontractor location', () => {
    expect(
      prepareReturnMoveDefaults({
        isSubcontract: true,
        partnerSubcontractorLocationId: 7n,
        baseLocationDestId: 9n,
      }),
    ).toEqual({
      locationDestId: 7n,
      isSubcontract: false,
    });
    expect(
      prepareReturnMoveDefaults({
        isSubcontract: false,
        partnerSubcontractorLocationId: 7n,
        baseLocationDestId: 9n,
      }),
    ).toEqual({
      locationDestId: 9n,
      isSubcontract: false,
    });
  });

  // _prepare_return_picking_default_values, stock_picking.py:54-58.
  test('the return picking targets the subcontractor when all moves are subcontracted', () => {
    expect(
      prepareReturnPickingDefaults({
        allMovesSubcontractAndPositive: true,
        partnerSubcontractorLocationId: 7n,
        baseLocationDestId: 9n,
      }),
    ).toBe(7n);
    expect(
      prepareReturnPickingDefaults({
        allMovesSubcontractAndPositive: false,
        partnerSubcontractorLocationId: 7n,
        baseLocationDestId: 9n,
      }),
    ).toBe(9n);
  });
});

describe('subcontract picking helpers', () => {
  // _is_subcontract, stock_picking.py:101-104.
  test('only an incoming picking with a subcontract move is a subcontract picking', () => {
    expect(
      isSubcontractPicking({ pickingTypeCode: 'incoming', moveIsSubcontract: [false, true] }),
    ).toBe(true);
    expect(isSubcontractPicking({ pickingTypeCode: 'internal', moveIsSubcontract: [true] })).toBe(
      false,
    );
    expect(isSubcontractPicking({ pickingTypeCode: 'incoming', moveIsSubcontract: [false] })).toBe(
      false,
    );
  });

  // _get_warehouse, stock_picking.py:110-111.
  test('the warehouse falls back from move to picking type to destination type', () => {
    expect(
      pickWarehouse({
        moveWarehouseId: 1n,
        pickingTypeWarehouseId: 2n,
        destPickingTypeWarehouseId: 3n,
      }),
    ).toBe(1n);
    expect(
      pickWarehouse({
        moveWarehouseId: null,
        pickingTypeWarehouseId: 2n,
        destPickingTypeWarehouseId: 3n,
      }),
    ).toBe(2n);
    expect(
      pickWarehouse({
        moveWarehouseId: null,
        pickingTypeWarehouseId: null,
        destPickingTypeWarehouseId: 3n,
      }),
    ).toBe(3n);
    expect(
      pickWarehouse({
        moveWarehouseId: null,
        pickingTypeWarehouseId: null,
        destPickingTypeWarehouseId: null,
      }),
    ).toBeNull();
  });

  // _prepare_subcontract_mo_vals, stock_picking.py:113-146.
  test('the subcontract MO values carry the picking and a shifted start date', () => {
    const vals = prepareSubcontractMoVals({
      companyId: 1n,
      subcontractorId: 7n,
      pickingId: 11n,
      productId: 21n,
      uomId: 31n,
      bomId: 41n,
      subcontractingLocationId: 51n,
      productUomQty: 2,
      quantity: 3,
      pickingTypeId: 61n,
      date: new Date('2024-01-10T00:00:00Z'),
      produceDelayDays: 2,
      origin: 'WH/IN/0001',
      referenceIds: [],
      moveId: 71n,
    });
    expect(vals).toEqual({
      companyId: 1n,
      subcontractorId: 7n,
      pickingIds: [11n],
      productId: 21n,
      uomId: 31n,
      bomId: 41n,
      locationSrcId: 51n,
      locationDestId: 51n,
      productQty: 2,
      pickingTypeId: 61n,
      dateStart: new Date('2024-01-08T00:00:00Z'),
      origin: 'WH/IN/0001',
      referenceIds: [],
      newReference: { name: 'WH/IN/0001', moveId: 71n },
    });
  });

  test('an existing reference is reused, and the demand is the quantity fallback', () => {
    const vals = prepareSubcontractMoVals({
      companyId: 1n,
      subcontractorId: 7n,
      pickingId: 11n,
      productId: 21n,
      uomId: 31n,
      bomId: 41n,
      subcontractingLocationId: 51n,
      productUomQty: 0,
      quantity: 3,
      pickingTypeId: 61n,
      date: new Date('2024-01-10T00:00:00Z'),
      produceDelayDays: 0,
      origin: 'WH/IN/0001',
      referenceIds: [81n],
      moveId: 71n,
    });
    expect(vals.productQty).toBe(3);
    expect(vals.referenceIds).toEqual([81n]);
    expect(vals.newReference).toBeNull();
  });

  // _get_subcontract_mo_confirmation_ctx, stock_picking.py:148-153.
  test('a cancelled backorder does not trigger the raw move rules', () => {
    expect(
      getSubcontractMoConfirmationCtx({ isSubcontract: true, cancelBackorder: false }),
    ).toEqual({ noProcurement: true });
    expect(getSubcontractMoConfirmationCtx({ isSubcontract: true, cancelBackorder: true })).toEqual(
      {},
    );
    expect(
      getSubcontractMoConfirmationCtx({ isSubcontract: false, cancelBackorder: false }),
    ).toEqual({});
  });
});

describe('subcontracted produce plan', () => {
  const detail = (overrides: Partial<SubcontractProduceDetail> = {}): SubcontractProduceDetail => ({
    moveId: 1n,
    companyId: 10n,
    productQty: 2,
    quantity: 2,
    compareToZero: 1,
    hasOrigProduction: false,
    origMoveDestCount: 0,
    origProductionId: null,
    origProductionQty: 0,
    ...overrides,
  });

  // _subcontracted_produce, stock_picking.py:155-207.
  test('MO values are grouped by company in first-seen order', () => {
    const plan = planSubcontractProduce([
      detail({ moveId: 1n, companyId: 10n }),
      detail({ moveId: 2n, companyId: 20n }),
      detail({ moveId: 3n, companyId: 10n }),
    ]);
    expect(plan).toEqual({
      complete: true,
      splits: [],
      groups: [
        { companyId: 10n, moveIds: [1n, 3n] },
        { companyId: 20n, moveIds: [2n] },
      ],
    });
  });

  test('a non-positive quantity is skipped', () => {
    const plan = planSubcontractProduce([
      detail({ compareToZero: 0 }),
      detail({ moveId: 2n, compareToZero: -1 }),
    ]);
    expect(plan.groups).toEqual([]);
  });

  test('a production with several destinations is split', () => {
    const plan = planSubcontractProduce([
      detail({
        hasOrigProduction: true,
        origMoveDestCount: 2,
        origProductionId: 5n,
        origProductionQty: 9,
        productQty: 4,
      }),
    ]);
    expect(plan).toEqual({
      complete: true,
      splits: [{ moveId: 1n, productionId: 5n, originalQty: 9, quantity: 4 }],
      groups: [],
    });
  });

  test('a production with a single destination aborts the whole plan', () => {
    const plan = planSubcontractProduce([
      detail({ moveId: 1n }),
      detail({ moveId: 2n, hasOrigProduction: true, origMoveDestCount: 1 }),
    ]);
    expect(plan).toEqual({ complete: false, splits: [], groups: [] });
  });
});
