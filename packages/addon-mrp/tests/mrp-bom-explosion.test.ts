import { describe, expect, test } from 'bun:test';

import { explodeBom } from '../index';
import type { BomExplosionInput, BomLineRef, BomRef } from '../index';

import { dozen, unit } from './fixtures';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_bom.py:455-510 (explode) and
// odoo-old/addons/mrp/tests/test_bom.py:47-84 (test_01_explode,
// test_02_explode_rounding).

const line = (
  id: bigint,
  productId: bigint,
  productQty: number,
  overrides: Partial<BomLineRef> = {},
): BomLineRef => ({
  id,
  sequence: 1,
  productId,
  productQty,
  uom: unit,
  operationId: null,
  childBomId: null,
  childBomType: null,
  productType: 'consu',
  ...overrides,
});

const bom = (id: bigint, lines: BomLineRef[], overrides: Partial<BomRef> = {}): BomRef => ({
  id,
  productQty: 1,
  uom: unit,
  lines,
  ...overrides,
});

const input = (overrides: Partial<BomExplosionInput>): BomExplosionInput => ({
  bom: bom(1n, []),
  productId: 100n,
  quantity: 1,
  uomDigits: 2,
  ...overrides,
});

describe('explodeBom', () => {
  test('a one-level BoM flattens every line with its quantity', () => {
    // test_01_explode: a normal BoM returns its own lines.
    const result = explodeBom(
      input({
        bom: bom(1n, [line(11n, 10n, 2), line(12n, 11n, 4)]),
        productId: 50n,
        quantity: 3,
      }),
    );
    expect(result.lines.map((entry) => [entry.line.id, entry.qty])).toEqual([
      [11n, 6],
      [12n, 12],
    ]);
    expect(result.boms).toEqual([
      { bomId: 1n, qty: 3, productId: 50n, originalQty: 3, parentLineId: null },
    ]);
  });

  test('the root batch size does not scale the quantity multiplier', () => {
    // Callers pass production_qty / bom.product_qty (mrp_production.py:657).
    const result = explodeBom(
      input({ bom: bom(1n, [line(11n, 10n, 2)], { productQty: 4 }), quantity: 1 }),
    );
    expect(result.lines[0].qty).toBe(2);
  });

  test('a two-level phantom BoM divides by the phantom batch size', () => {
    // test_02_explode_rounding: 10 units of CMP1, whose kit makes 5000 for 50 CMP2.
    const result = explodeBom(
      input({
        bom: bom(1n, [line(11n, 200n, 10)]),
        phantomBomsByProduct: new Map([
          [200n, bom(2n, [line(21n, 300n, 50)], { productQty: 5000 })],
        ]),
      }),
    );
    expect(result.lines.map((entry) => [entry.line.id, entry.qty])).toEqual([[21n, 0.1]]);
    expect(result.boms.map((entry) => entry.bomId)).toEqual([1n, 2n]);
    expect(result.boms[1].qty).toBeCloseTo(0.002, 10);
  });

  test('the phantom line UoM is converted to the phantom BoM UoM without rounding', () => {
    // One dozen of the kit, whose BoM is in units: 1 * 12 / 1 = 12.
    const result = explodeBom(
      input({
        bom: bom(1n, [line(11n, 200n, 1, { uom: dozen })]),
        phantomBomsByProduct: new Map([[200n, bom(2n, [line(21n, 300n, 2)])]]),
      }),
    );
    expect(result.lines.map((entry) => entry.qty)).toEqual([24]);
  });

  test('component quantities are rounded UP at the Product Unit precision', () => {
    // 3 * 2.03 / 4 = 1.5225 becomes 1.53, not 1.52.
    const result = explodeBom(
      input({
        bom: bom(1n, [line(11n, 200n, 2.03)]),
        quantity: 3,
        phantomBomsByProduct: new Map([[200n, bom(2n, [line(21n, 300n, 1)], { productQty: 4 })]]),
      }),
    );
    expect(result.lines[0].qty).toBe(1.53);
  });

  test('phantom lines are exploded depth-first and keep their hierarchy', () => {
    const result = explodeBom(
      input({
        bom: bom(1n, [line(11n, 200n, 1), line(12n, 400n, 1)]),
        phantomBomsByProduct: new Map([
          [200n, bom(2n, [line(21n, 300n, 1), line(22n, 301n, 1)])],
          [300n, bom(3n, [line(31n, 302n, 1)])],
        ]),
      }),
    );
    expect(result.lines.map((entry) => entry.line.id)).toEqual([31n, 22n, 12n]);
    expect(result.boms.map((entry) => entry.bomId)).toEqual([1n, 2n, 3n]);
    expect(result.lines.map((entry) => entry.parentLineId)).toEqual([21n, 11n, null]);
    expect(result.lines.map((entry) => entry.productId)).toEqual([300n, 200n, 100n]);
  });

  test('a phantom BoM with no lines is recorded but contributes no component', () => {
    const result = explodeBom(
      input({
        bom: bom(1n, [line(11n, 200n, 2)]),
        phantomBomsByProduct: new Map([[200n, bom(2n, [])]]),
      }),
    );
    expect(result.lines).toEqual([]);
    expect(result.boms.map((entry) => [entry.bomId, entry.parentLineId])).toEqual([
      [1n, null],
      [2n, 11n],
    ]);
  });

  test('a normal child BoM is a component, not an explosion', () => {
    // _bom_find is filtered to bom_type='phantom'.
    const result = explodeBom(
      input({
        bom: bom(1n, [line(11n, 200n, 2, { childBomId: 60n, childBomType: 'normal' })]),
      }),
    );
    expect(result.lines.map((entry) => [entry.line.id, entry.qty])).toEqual([[11n, 2]]);
    expect(result.boms).toHaveLength(1);
  });

  test('a skipped line is neither exploded nor consumed', () => {
    const result = explodeBom(
      input({
        bom: bom(1n, [line(11n, 200n, 1), line(12n, 400n, 1)]),
        phantomBomsByProduct: new Map([[200n, bom(2n, [line(21n, 300n, 1)])]]),
        shouldSkipLine: (entry) => entry.id === 11n,
      }),
    );
    expect(result.lines.map((entry) => entry.line.id)).toEqual([12n]);
    expect(result.boms.map((entry) => entry.bomId)).toEqual([1n]);
  });

  test('the same kit in two sibling lines is not a cycle', () => {
    const result = explodeBom(
      input({
        bom: bom(1n, [line(11n, 200n, 1), line(12n, 200n, 1)]),
        phantomBomsByProduct: new Map([[200n, bom(2n, [line(21n, 300n, 1)])]]),
      }),
    );
    expect(result.lines.map((entry) => entry.line.id)).toEqual([21n, 21n]);
  });

  test('a phantom BoM that contains itself is rejected', () => {
    expect(() =>
      explodeBom(
        input({
          bom: bom(1n, [line(11n, 200n, 1)]),
          phantomBomsByProduct: new Map([[200n, bom(2n, [line(21n, 200n, 1)])]]),
        }),
      ),
    ).toThrow('BoM explosion cycle detected: 1 -> 2 -> 2');
  });

  test('an indirect phantom cycle is rejected', () => {
    expect(() =>
      explodeBom(
        input({
          bom: bom(1n, [line(11n, 200n, 1)]),
          phantomBomsByProduct: new Map([
            [200n, bom(2n, [line(21n, 300n, 1)])],
            [300n, bom(3n, [line(31n, 200n, 1)])],
          ]),
        }),
      ),
    ).toThrow('BoM explosion cycle detected: 1 -> 2 -> 3 -> 2');
  });

  test('a zero phantom batch size is a division by zero', () => {
    expect(() =>
      explodeBom(
        input({
          bom: bom(1n, [line(11n, 200n, 1)]),
          phantomBomsByProduct: new Map([[200n, bom(2n, [], { productQty: 0 })]]),
        }),
      ),
    ).toThrow('float division by zero: BoM batch size is zero');
  });
});
