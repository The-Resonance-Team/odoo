import { describe, expect, test } from 'bun:test';

import {
  selectKitBomLineIds,
  selectKitComponentProductIds,
  selectStockMovesToConsider,
} from '../index';
import type { KitBomLineView, PosStockMove } from '../index';

import { makeBom, makeBomLine } from './fixtures';

// Odoo 20 source: odoo-old/addons/pos_mrp/models/pos_order_line.py:9-18.
// Odoo cases: odoo-old/addons/pos_mrp/tests/test_pos_mrp_flow.py.

const compOne = 201n;
const compTwo = 202n;

const lineView = (id: bigint, attributeValueIds: readonly bigint[] = []): KitBomLineView => ({
  id,
  attributeValueIds,
});

describe('selectKitBomLineIds', () => {
  test('a BoM line without attribute values applies to every variant', () => {
    expect(selectKitBomLineIds([[lineView(11n), lineView(12n, [101n])]], [])).toEqual([11n]);
  });

  test('exclusive variant lines select the line of the sold variant', () => {
    // test_bom_variant_exclusive_bom_lines (test_pos_mrp_flow.py:161): the S
    // variant consumes 1 component and the L variant 2, both at price 10, so
    // the Odoo total_cost assertions are 10 and 20.
    const boms = [[lineView(11n, [101n]), lineView(12n, [102n])]];
    expect(selectKitBomLineIds(boms, [101n])).toEqual([11n]);
    expect(selectKitBomLineIds(boms, [102n])).toEqual([12n]);
  });

  test('a line applies only when all of its values are on the variant', () => {
    expect(selectKitBomLineIds([[lineView(11n, [101n, 102n])]], [101n])).toEqual([]);
    expect(selectKitBomLineIds([[lineView(11n, [101n, 102n])]], [101n, 102n])).toEqual([11n]);
  });

  test('lines keep BoM order across the exploded BoMs', () => {
    expect(selectKitBomLineIds([[lineView(12n)], [lineView(21n)]], [])).toEqual([12n, 21n]);
  });
});

describe('selectKitComponentProductIds', () => {
  test('component products replace the kit when it has BoMs and components', () => {
    expect(selectKitComponentProductIds(true, [compOne, compTwo], 100n)).toEqual([
      compOne,
      compTwo,
    ]);
  });

  test('an empty component list falls back to the product id', () => {
    // Python: (product.bom_ids and []) or [product.id].
    expect(selectKitComponentProductIds(true, [], 100n)).toEqual([100n]);
  });

  test('without BoMs the product id is used', () => {
    expect(selectKitComponentProductIds(false, [compOne], 100n)).toEqual([100n]);
  });
});

describe('selectStockMovesToConsider', () => {
  const moves: PosStockMove[] = [
    { productId: compOne, bomLineId: 11n },
    { productId: compTwo, bomLineId: 12n },
    { productId: compOne, bomLineId: null },
    { productId: 999n, bomLineId: 11n },
  ];

  test('without a phantom BoM only the product own moves are considered', () => {
    // pos_stock super: stock_moves.filtered(product_id == product.id).
    const selected = selectStockMovesToConsider({
      stockMoves: moves,
      productId: compOne,
      variantValueIds: [],
      productHasBoms: false,
      phantomBom: null,
      bomLinesByBomId: new Map(),
      quantity: 1,
      uomDigits: 2,
    });
    expect(selected).toEqual([
      { productId: compOne, bomLineId: 11n },
      { productId: compOne, bomLineId: null },
    ]);
  });

  test('a kit considers its component moves on applicable BoM lines', () => {
    // test_bom_kit_order_total_cost (test_pos_mrp_flow.py:11): kit_two is
    // component one plus component two, both at standard price 10, so the
    // Odoo total_cost is 20.
    const phantomBom = makeBom(1n, [
      makeBomLine({ id: 11n, productId: compOne }),
      makeBomLine({ id: 12n, productId: compTwo }),
    ]);
    const selected = selectStockMovesToConsider({
      stockMoves: moves,
      productId: 100n,
      variantValueIds: [],
      productHasBoms: true,
      phantomBom,
      bomLinesByBomId: new Map([[1n, [lineView(11n), lineView(12n)]]]),
      quantity: 1,
      uomDigits: 2,
    });
    expect(selected).toEqual([
      { productId: compOne, bomLineId: 11n },
      { productId: compTwo, bomLineId: 12n },
    ]);
    const standardPrices = new Map<bigint, number>([
      [compOne, 10],
      [compTwo, 10],
    ]);
    expect(selected.reduce((sum, move) => sum + (standardPrices.get(move.productId) ?? 0), 0)).toBe(
      20,
    );
  });

  test('a shared component is considered by each kit', () => {
    // test_bom_kit_order_total_cost_with_shared_component
    // (test_pos_mrp_flow.py:112): kit one costs 10 and kit two 20.
    const kitOne = makeBom(1n, [makeBomLine({ id: 11n, productId: compOne })]);
    const kitTwo = makeBom(2n, [
      makeBomLine({ id: 21n, productId: compOne }),
      makeBomLine({ id: 22n, productId: compTwo }),
    ]);
    const stockMoves: PosStockMove[] = [
      { productId: compOne, bomLineId: 11n },
      { productId: compOne, bomLineId: 21n },
      { productId: compTwo, bomLineId: 22n },
    ];
    const select = (phantomBom: typeof kitOne, bomLineIds: readonly KitBomLineView[]) =>
      selectStockMovesToConsider({
        stockMoves,
        productId: 100n,
        variantValueIds: [],
        productHasBoms: true,
        phantomBom,
        bomLinesByBomId: new Map([[phantomBom.id, bomLineIds]]),
        quantity: 1,
        uomDigits: 2,
      });
    expect(select(kitOne, [lineView(11n)])).toEqual([{ productId: compOne, bomLineId: 11n }]);
    expect(select(kitTwo, [lineView(21n), lineView(22n)])).toEqual([
      { productId: compOne, bomLineId: 21n },
      { productId: compTwo, bomLineId: 22n },
    ]);
  });

  test('nested kits flatten to their deepest components', () => {
    // test_bom_nested_kit_order_total_cost_with_shared_component
    // (test_pos_mrp_flow.py:134).
    const componentKit = 300n;
    const rootBom = makeBom(1n, [makeBomLine({ id: 11n, productId: componentKit })]);
    const childBom = makeBom(2n, [makeBomLine({ id: 21n, productId: compOne })]);
    const selected = selectStockMovesToConsider({
      stockMoves: [
        { productId: compOne, bomLineId: 21n },
        { productId: componentKit, bomLineId: 11n },
      ],
      productId: 100n,
      variantValueIds: [],
      productHasBoms: true,
      phantomBom: rootBom,
      phantomBomsByProduct: new Map([[componentKit, childBom]]),
      bomLinesByBomId: new Map([
        [1n, [lineView(11n)]],
        [2n, [lineView(21n)]],
      ]),
      quantity: 1,
      uomDigits: 2,
    });
    expect(selected).toEqual([{ productId: compOne, bomLineId: 21n }]);
  });

  test('a move without a BoM line is never considered for a kit', () => {
    const phantomBom = makeBom(1n, [makeBomLine({ id: 11n, productId: compOne })]);
    const selected = selectStockMovesToConsider({
      stockMoves: [{ productId: compOne, bomLineId: null }],
      productId: 100n,
      variantValueIds: [],
      productHasBoms: true,
      phantomBom,
      bomLinesByBomId: new Map([[1n, [lineView(11n)]]]),
      quantity: 1,
      uomDigits: 2,
    });
    expect(selected).toEqual([]);
  });
});
