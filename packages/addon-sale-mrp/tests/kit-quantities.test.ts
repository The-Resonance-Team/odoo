import { describe, expect, test } from 'bun:test';

import { computeKitQuantities } from '../index';
import type { KitQuantityInput, KitQuantityLine, KitQuantityMove } from '../index';

import { dozen, unit } from './fixtures';

// Odoo 20 source: odoo-old/addons/mrp/models/stock_move.py:601-655
// (_compute_kit_quantities), exercised through sale_mrp's kit tests:
// test_sale_mrp_kit_bom.py, test_sale_mrp_flow.py and
// test_sale_mrp_kit_bom.py::test_sale_multistep_kit_qty_change.

const move = (
  overrides: Partial<KitQuantityMove> & Pick<KitQuantityMove, 'id' | 'bomLineId'>,
): KitQuantityMove => ({
  picked: true,
  quantity: 0,
  uom: unit,
  productUom: unit,
  productQty: 0,
  moveOrigIds: [],
  ...overrides,
});

const line = (
  overrides: Partial<KitQuantityLine> & Pick<KitQuantityLine, 'bomLineId'>,
): KitQuantityLine => ({
  productType: 'consu',
  uom: unit,
  productUom: unit,
  qty: 0,
  originalQty: 1,
  ...overrides,
});

const input = (overrides: Partial<KitQuantityInput>): KitQuantityInput => ({
  kitBomProductQty: 1,
  lines: [],
  moves: [],
  incomingMoveIds: new Set(),
  outgoingMoveIds: new Set(),
  uomDigits: 2,
  ...overrides,
});

describe('computeKitQuantities (_compute_kit_quantities)', () => {
  test('the smallest component ratio is the kit quantity', () => {
    const moves = [
      move({ id: 1n, bomLineId: 11n, quantity: 20 }),
      move({ id: 2n, bomLineId: 12n, quantity: 10 }),
    ];
    const lines = [
      line({ bomLineId: 11n, qty: 20, originalQty: 10 }),
      line({ bomLineId: 12n, qty: 10, originalQty: 10 }),
    ];
    expect(computeKitQuantities(input({ lines, moves, incomingMoveIds: new Set([1n, 2n]) }))).toBe(
      10,
    );
  });

  test('a partial component floors the kit quantity', () => {
    const moves = [
      move({ id: 1n, bomLineId: 11n, quantity: 20 }),
      move({ id: 2n, bomLineId: 12n, quantity: 5 }),
    ];
    const lines = [
      line({ bomLineId: 11n, qty: 20, originalQty: 10 }),
      line({ bomLineId: 12n, qty: 10, originalQty: 10 }),
    ];
    expect(computeKitQuantities(input({ lines, moves, incomingMoveIds: new Set([1n, 2n]) }))).toBe(
      5,
    );
  });

  test('a partially delivered multi-component kit floors to zero', () => {
    // test_01_sale_mrp_delivery_kit: one of each component when the kit needs
    // one and four.
    const moves = [
      move({ id: 1n, bomLineId: 11n, quantity: 1 }),
      move({ id: 2n, bomLineId: 12n, quantity: 1 }),
    ];
    const lines = [
      line({ bomLineId: 11n, qty: 5, originalQty: 5 }),
      line({ bomLineId: 12n, qty: 20, originalQty: 5 }),
    ];
    expect(computeKitQuantities(input({ lines, moves, incomingMoveIds: new Set([1n, 2n]) }))).toBe(
      0,
    );
  });

  test('outgoing moves are subtracted from incoming ones', () => {
    const moves = [
      move({ id: 1n, bomLineId: 11n, quantity: 10 }),
      move({ id: 2n, bomLineId: 11n, quantity: 4 }),
    ];
    const lines = [line({ bomLineId: 11n, qty: 10, originalQty: 10 })];
    expect(
      computeKitQuantities(
        input({
          lines,
          moves,
          incomingMoveIds: new Set([1n]),
          outgoingMoveIds: new Set([2n]),
        }),
      ),
    ).toBe(6);
  });

  test('a component without moves makes the kit zero', () => {
    const moves = [move({ id: 1n, bomLineId: 11n, quantity: 20 })];
    const lines = [
      line({ bomLineId: 11n, qty: 20, originalQty: 10 }),
      line({ bomLineId: 12n, qty: 10, originalQty: 10 }),
    ];
    expect(computeKitQuantities(input({ lines, moves, incomingMoveIds: new Set([1n]) }))).toBe(0);
  });

  test('the batch size divides the per-kit quantity (multistep kit)', () => {
    // test_sale_multistep_kit_qty_change: 2 kit_prod = 5 sub_kit, 3 sub_kit = 1
    // component; 15 exploded kit units need 25 components.
    const moves = [move({ id: 1n, bomLineId: 11n, quantity: 25 })];
    const lines = [line({ bomLineId: 11n, qty: 25, originalQty: 15 })];
    expect(
      computeKitQuantities(
        input({
          kitBomProductQty: 2,
          lines,
          moves,
          incomingMoveIds: new Set([1n]),
        }),
      ),
    ).toBe(30);
  });

  test('component quantities are converted from the BoM line UoM', () => {
    const moves = [move({ id: 1n, bomLineId: 11n, quantity: 24 })];
    const lines = [line({ bomLineId: 11n, uom: dozen, productUom: unit, qty: 2, originalQty: 10 })];
    expect(computeKitQuantities(input({ lines, moves, incomingMoveIds: new Set([1n]) }))).toBe(10);
  });

  test('an unpicked move counts its demand in the product UoM', () => {
    const moves = [move({ id: 1n, bomLineId: 11n, picked: false, productQty: 8 })];
    const lines = [line({ bomLineId: 11n, qty: 10, originalQty: 10 })];
    expect(computeKitQuantities(input({ lines, moves, incomingMoveIds: new Set([1n]) }))).toBe(8);
  });

  test('only the last move of a chain counts', () => {
    const moves = [
      move({ id: 1n, bomLineId: 11n, quantity: 4 }),
      move({ id: 2n, bomLineId: 11n, quantity: 10, moveOrigIds: [1n] }),
    ];
    const lines = [line({ bomLineId: 11n, qty: 10, originalQty: 10 })];
    expect(computeKitQuantities(input({ lines, moves, incomingMoveIds: new Set([1n, 2n]) }))).toBe(
      10,
    );
  });

  test('service and zero-quantity components are skipped', () => {
    const moves = [move({ id: 1n, bomLineId: 11n, quantity: 10 })];
    const lines = [
      line({ bomLineId: 11n, qty: 10, originalQty: 10 }),
      line({ bomLineId: 12n, productType: 'service', qty: 1, originalQty: 1 }),
      line({ bomLineId: 13n, qty: 0, originalQty: 1 }),
    ];
    expect(computeKitQuantities(input({ lines, moves, incomingMoveIds: new Set([1n]) }))).toBe(10);
  });

  test('a zero BoM batch size is a division by zero', () => {
    expect(() => computeKitQuantities(input({ kitBomProductQty: 0 }))).toThrow(
      'float division by zero',
    );
  });
});
