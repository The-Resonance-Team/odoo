import { describe, expect, test } from 'bun:test';

import { computeKitSalePrices } from '../index';

import { baseInput, bom, bomLine, unit } from './fixtures';

// Odoo 20 source: odoo-old/addons/mrp_delivery/models/stock_move_line.py:11-34.
// These cases cover the branches the Odoo database tests do not isolate: the
// rounding-residue correction, the defaultdict fallbacks and the kit filter.

describe('computeKitSalePrices fallbacks (stock_move_line.py:11-34)', () => {
  test('the rounding residue is added to the first kit line of the sale line', () => {
    // Six components at 10 each: exploded list price 60, sale total 100. Every
    // exact share is 16.666... rounded to 16.67, so the six lines deviate by
    // -0.02 in total; the first line takes it: 16.67 - 0.02 = 16.65.
    const kit = 70n;
    const saleLine = 71n;
    const components = [60n, 61n, 62n, 63n, 64n, 65n];
    const plan = computeKitSalePrices(
      baseInput({
        moveLines: components.map((productId, index) => ({
          id: 78n + BigInt(index),
          moveId: 72n + BigInt(index),
          productId,
          quantity: 1,
        })),
        movesById: new Map(
          components.map((_, index) => [
            72n + BigInt(index),
            { bomType: 'phantom', saleLineId: saleLine },
          ]),
        ),
        saleLinesById: new Map([
          [
            saleLine,
            {
              productId: kit,
              productUom: unit,
              productUomQty: 1,
              priceTotal: 100,
              currencyRounding: 0.01,
            },
          ],
        ]),
        productsById: new Map([
          [kit, { uom: unit, listPrice: 100 }],
          ...components.map((productId) => [productId, { uom: unit, listPrice: 10 }] as const),
        ]),
        phantomBomsByProduct: new Map([
          [
            kit,
            bom(
              90n,
              components.map((productId, index) => bomLine(91n + BigInt(index), productId, 1)),
            ),
          ],
        ]),
      }),
    );
    expect([...plan.salePrices.values()]).toEqual([16.65, 16.67, 16.67, 16.67, 16.67, 16.67]);
  });

  test('a missing phantom BoM falls back to list price times quantity', () => {
    // _bom_find returns the empty mrp.bom by default, so its explosion is
    // empty and the sale line's exploded list price stays 0.
    const kit = 100n;
    const component = 104n;
    const plan = computeKitSalePrices(
      baseInput({
        moveLines: [
          { id: 103n, moveId: 102n, productId: component, quantity: 3 },
          // No sale line at all: the empty recordset also keys the price at 0.
          { id: 105n, moveId: 106n, productId: component, quantity: 5 },
        ],
        movesById: new Map([
          [102n, { bomType: 'phantom', saleLineId: 101n }],
          [106n, { bomType: 'phantom', saleLineId: null }],
        ]),
        saleLinesById: new Map([
          [
            101n,
            {
              productId: kit,
              productUom: unit,
              productUomQty: 1,
              priceTotal: 50,
              currencyRounding: 0.01,
            },
          ],
        ]),
        productsById: new Map([
          [kit, { uom: unit, listPrice: 10 }],
          [component, { uom: unit, listPrice: 7 }],
        ]),
      }),
    );
    expect([...plan.salePrices]).toEqual([
      [103n, 21],
      [105n, 35],
    ]);
  });

  test('an empty phantom BoM also falls back to list price times quantity', () => {
    const kit = 110n;
    const component = 111n;
    const plan = computeKitSalePrices(
      baseInput({
        moveLines: [{ id: 112n, moveId: 113n, productId: component, quantity: 2 }],
        movesById: new Map([[113n, { bomType: 'phantom', saleLineId: 114n }]]),
        saleLinesById: new Map([
          [
            114n,
            {
              productId: kit,
              productUom: unit,
              productUomQty: 1,
              priceTotal: 50,
              currencyRounding: 0.01,
            },
          ],
        ]),
        productsById: new Map([
          [kit, { uom: unit, listPrice: 10 }],
          [component, { uom: unit, listPrice: 9 }],
        ]),
        phantomBomsByProduct: new Map([[kit, bom(115n, [])]]),
      }),
    );
    expect([...plan.salePrices]).toEqual([[112n, 18]]);
  });

  test('only phantom BoM move lines are kit lines', () => {
    const plan = computeKitSalePrices(
      baseInput({
        moveLines: [
          { id: 120n, moveId: 121n, productId: 1n, quantity: 1 },
          { id: 122n, moveId: 123n, productId: 1n, quantity: 1 },
          { id: 124n, moveId: 125n, productId: 1n, quantity: 1 },
        ],
        movesById: new Map([
          [121n, { bomType: null, saleLineId: 126n }],
          [123n, { bomType: 'normal', saleLineId: 126n }],
          [125n, { bomType: 'phantom', saleLineId: 126n }],
        ]),
        saleLinesById: new Map([
          [
            126n,
            {
              productId: 1n,
              productUom: unit,
              productUomQty: 1,
              priceTotal: 10,
              currencyRounding: 0.01,
            },
          ],
        ]),
        productsById: new Map([[1n, { uom: unit, listPrice: 10 }]]),
        phantomBomsByProduct: new Map([[1n, bom(127n, [bomLine(128n, 1n, 1)])]]),
      }),
    );
    expect(plan.otherMoveLineIds).toEqual([120n, 122n]);
    expect([...plan.salePrices.keys()]).toEqual([124n]);
  });
});
