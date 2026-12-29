import { describe, expect, test } from 'bun:test';

import {
  applyKitComponentBomLines,
  computeProductionGroupId,
  computeQtyProcurement,
  computeUpstreamDocuments,
  getSaleOrderLineProduct,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_mrp/models/purchase.py:92-133.

describe('computeProductionGroupId (purchase.py:92-100)', () => {
  test('exactly one referenced production group is copied', () => {
    expect(computeProductionGroupId([7n])).toBe(7n);
    expect(computeProductionGroupId([])).toBeNull();
    expect(computeProductionGroupId([7n, 8n])).toBeNull();
  });
});

describe('applyKitComponentBomLines (purchase.py:101-109)', () => {
  test('exploded component lines set the move BoM line', () => {
    const moves = [
      { productId: 1n, bomLineId: null },
      { productId: 2n, bomLineId: 5n },
    ];
    expect(
      applyKitComponentBomLines(
        moves,
        new Map([
          [1n, 10n],
          [2n, 11n],
        ]),
      ),
    ).toEqual([
      { productId: 1n, bomLineId: 10n },
      { productId: 2n, bomLineId: 11n },
    ]);
  });

  test('a product without an exploded line keeps its values', () => {
    expect(applyKitComponentBomLines([{ productId: 3n, bomLineId: 6n }], new Map())).toEqual([
      { productId: 3n, bomLineId: 6n },
    ]);
  });
});

describe('computeQtyProcurement (purchase.py:114-123)', () => {
  test('a kit whose quantity changed returns the previous quantity', () => {
    expect(
      computeQtyProcurement({
        hasKitBom: true,
        previousProductQty: new Map([[3n, 42]]),
        lineId: 3n,
        baseQtyProcurement: 7,
      }),
    ).toBe(42);
  });

  test('a line missing from the context map is zero', () => {
    expect(
      computeQtyProcurement({
        hasKitBom: true,
        previousProductQty: new Map(),
        lineId: 3n,
        baseQtyProcurement: 7,
      }),
    ).toBe(0);
  });

  test('without a kit or without the context key super() wins', () => {
    expect(
      computeQtyProcurement({
        hasKitBom: false,
        previousProductQty: new Map([[3n, 42]]),
        lineId: 3n,
        baseQtyProcurement: 7,
      }),
    ).toBe(7);
    expect(
      computeQtyProcurement({
        hasKitBom: true,
        previousProductQty: null,
        lineId: 3n,
        baseQtyProcurement: 7,
      }),
    ).toBe(7);
  });
});

describe('computeUpstreamDocuments (purchase.py:111-112)', () => {
  test('one entry with the order, its salesperson and the visited set', () => {
    const visited = [1n, 2n] as const;
    expect(computeUpstreamDocuments(10n, 4n, visited)).toEqual([
      { documentId: 10n, responsibleId: 4n, visited },
    ]);
    expect(computeUpstreamDocuments(10n, null, [])[0]).toEqual({
      documentId: 10n,
      responsibleId: null,
      visited: [],
    });
  });
});

describe('getSaleOrderLineProduct (purchase.py:132-133)', () => {
  test('the purchase_mrp hook has no sale line product', () => {
    expect(getSaleOrderLineProduct()).toBeNull();
  });
});
