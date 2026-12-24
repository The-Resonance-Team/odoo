import { describe, expect, test } from 'bun:test';

import type { SalePriceMove } from '../index';
import { computeKitSalePrices } from '../index';

import { baseInput, bom, bomLine, cm, dozen, meter, pack6, unit } from './fixtures';

// Odoo 20 source: odoo-old/addons/mrp_delivery/models/stock_move_line.py:11-34.
// Odoo cases: odoo-old/addons/mrp_delivery/tests/test_delivery_mrp_kit.py:22-80
// (test_sale_mrp_kit_sale_price_with_different_uoms) and :82-162
// (test_sale_price_repartition_on_kit_product). The Odoo tests are database
// tests; the pure expectations are rebuilt here with plain values.

describe('computeKitSalePrices repartition (stock_move_line.py:11-34)', () => {
  test('a kit sold with different component UoMs splits its price over the components', () => {
    // test_sale_mrp_kit_sale_price_with_different_uoms: 1 x kit at 200 + 15% tax
    // = 230. The kit is 10 m of A (list 0.08, UoM cm) and 2 dozen of B
    // (list 5, UoM unit): exploded list price = 1000 * 0.08 + 24 * 5 = 200.
    const kit = 100n;
    const componentA = 101n;
    const componentB = 102n;
    const saleLine = 200n;
    const moveA = 300n;
    const moveB = 301n;
    const lineA = 400n;
    const lineB = 401n;
    const plan = computeKitSalePrices(
      baseInput({
        moveLines: [
          { id: lineA, moveId: moveA, productId: componentA, quantity: 1000 },
          { id: lineB, moveId: moveB, productId: componentB, quantity: 24 },
        ],
        movesById: new Map([
          [moveA, { bomType: 'phantom', saleLineId: saleLine }],
          [moveB, { bomType: 'phantom', saleLineId: saleLine }],
        ]),
        saleLinesById: new Map([
          [
            saleLine,
            {
              productId: kit,
              productUom: unit,
              productUomQty: 1,
              priceTotal: 230,
              currencyRounding: 0.01,
            },
          ],
        ]),
        productsById: new Map([
          [kit, { uom: unit, listPrice: 200 }],
          [componentA, { uom: cm, listPrice: 0.08 }],
          [componentB, { uom: unit, listPrice: 5 }],
        ]),
        phantomBomsByProduct: new Map([
          [
            kit,
            bom(1n, [
              bomLine(11n, componentA, 10, { uom: meter }),
              bomLine(12n, componentB, 2, { uom: dozen }),
            ]),
          ],
        ]),
      }),
    );
    expect([...plan.salePrices]).toEqual([
      [lineA, 92],
      [lineB, 138],
    ]);
    expect((plan.salePrices.get(lineA) ?? 0) + (plan.salePrices.get(lineB) ?? 0)).toBe(230);
  });

  test('each kit sale line is repartitioned over its exploded components', () => {
    // test_sale_price_repartition_on_kit_product. Kit 1 (120) is service 10 +
    // comp 1 (20) + give away (0) + 2 x kit 2; kit 2 (50) is service 10 +
    // comp 1 (20) + comp 2 (30). Sale totals include 15% tax: 276 and 345.
    const kit1 = 10n;
    const kit2 = 11n;
    const comp1 = 12n;
    const comp2 = 13n;
    const giveAway = 14n;
    const service = 15n;
    const sol1 = 20n;
    const sol2 = 21n;
    const sol3 = 22n;
    const bomKit1 = 30n;
    const bomKit2 = 31n;
    const phantomMove = (saleLineId: bigint) => ({ bomType: 'phantom', saleLineId });
    const kit2Lines = [bomLine(36n, service, 1), bomLine(37n, comp1, 1), bomLine(38n, comp2, 1)];
    const plan = computeKitSalePrices(
      baseInput({
        moveLines: [
          { id: 40n, moveId: 50n, productId: comp1, quantity: 2 },
          { id: 41n, moveId: 51n, productId: comp1, quantity: 2 },
          { id: 42n, moveId: 52n, productId: comp1, quantity: 4 },
          { id: 43n, moveId: 53n, productId: comp2, quantity: 4 },
          { id: 44n, moveId: 54n, productId: giveAway, quantity: 2 },
          { id: 45n, moveId: 55n, productId: comp1, quantity: 6 },
          { id: 46n, moveId: 56n, productId: comp2, quantity: 6 },
        ],
        movesById: new Map<bigint, SalePriceMove>([
          [50n, { bomType: null, saleLineId: sol1 }],
          [51n, phantomMove(sol2)],
          [52n, phantomMove(sol2)],
          [53n, phantomMove(sol2)],
          [54n, phantomMove(sol2)],
          [55n, phantomMove(sol3)],
          [56n, phantomMove(sol3)],
        ]),
        saleLinesById: new Map([
          [
            sol1,
            {
              productId: comp1,
              productUom: unit,
              productUomQty: 2,
              priceTotal: 46,
              currencyRounding: 0.01,
            },
          ],
          [
            sol2,
            {
              productId: kit1,
              productUom: unit,
              productUomQty: 2,
              priceTotal: 276,
              currencyRounding: 0.01,
            },
          ],
          [
            sol3,
            {
              productId: kit2,
              productUom: pack6,
              productUomQty: 1,
              priceTotal: 345,
              currencyRounding: 0.01,
            },
          ],
        ]),
        productsById: new Map([
          [kit1, { uom: unit, listPrice: 120 }],
          [kit2, { uom: unit, listPrice: 50 }],
          [comp1, { uom: unit, listPrice: 20 }],
          [comp2, { uom: unit, listPrice: 30 }],
          [giveAway, { uom: unit, listPrice: 0 }],
          [service, { uom: unit, listPrice: 10 }],
        ]),
        phantomBomsByProduct: new Map([
          [
            kit1,
            bom(bomKit1, [
              bomLine(32n, service, 1),
              bomLine(33n, comp1, 1),
              bomLine(34n, giveAway, 1),
              bomLine(35n, kit2, 2),
            ]),
          ],
          [kit2, bom(bomKit2, kit2Lines)],
        ]),
        phantomBomsForExplode: new Map([[kit2, bom(bomKit2, kit2Lines)]]),
      }),
    );
    expect([...plan.salePrices]).toEqual([
      [41n, 36.8],
      [42n, 73.6],
      [43n, 110.4],
      [44n, 0],
      [45n, 115],
      [46n, 172.5],
    ]);
    // The direct comp 1 line is stock_delivery's base compute, left to the caller.
    expect(plan.otherMoveLineIds).toEqual([40n]);
  });
});
