import { describe, expect, test } from 'bun:test';

import type { BomLineRef, BomRef } from '@odoo/addon-mrp';
import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computeKitMoveDestsInitialDemand,
  computeKitQuantities,
  computeKitQuantitiesFromMoves,
  MOVE_DESTS_KIT_FILTERS,
  prepareQtyReceived,
  PURCHASE_KIT_FILTERS,
  type KitMoveFacts,
  type QtyReceivedLineFacts,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_mrp/models/purchase.py:59-70,
// 72-90, 125-130 and odoo-old/addons/mrp/models/stock_move.py:601-662.
// Odoo cases: test_purchase_mrp_flow.py test_purchase_multistep_kit_qty_change
// (:876-934), test_01_sale_mrp_kit_qty_delivered (:294-472).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

const KIT = 10n;
const SUB_KIT = 11n;
const COMPONENT = 12n;

function bomLine(
  overrides: Partial<BomLineRef> & { id: bigint; productId: bigint; productQty: number },
): BomLineRef {
  return {
    sequence: 10,
    uom: unit,
    operationId: null,
    childBomId: null,
    childBomType: null,
    productType: 'consu',
    ...overrides,
  };
}

const subKitLine = bomLine({ id: 1000n, productId: SUB_KIT, productQty: 5 });
const componentLine = bomLine({ id: 2000n, productId: COMPONENT, productQty: 1 });
const kitBom: BomRef = { id: 100n, productQty: 2, uom: unit, lines: [subKitLine] };
const subKitBom: BomRef = { id: 200n, productQty: 3, uom: unit, lines: [componentLine] };
const phantomBoms = new Map<bigint, BomRef>([[SUB_KIT, subKitBom]]);

function move(overrides: Partial<KitMoveFacts> = {}): KitMoveFacts {
  return {
    id: 1n,
    bomLineId: componentLine.id,
    state: 'done',
    picked: true,
    quantity: 25,
    productQty: 25,
    uom: unit,
    productId: COMPONENT,
    productUom: unit,
    locationDestUsage: 'internal',
    isIncoming: true,
    isOutgoing: false,
    originReturnedMoveId: null,
    toRefund: false,
    moveOrigIds: [],
    ...overrides,
  };
}

function resolveProductUom(): UnitOfMeasure {
  return unit;
}

describe('computeKitQuantities (mrp stock_move.py:601-662)', () => {
  test('6 kit_prod == 5 component: 25 components count as 30 kits', () => {
    expect(
      computeKitQuantities({
        moves: [move()],
        productId: KIT,
        kitQty: 30,
        kitBom,
        phantomBomsByProduct: phantomBoms,
        productUnitDigits: 2,
        resolveProductUom,
      }),
    ).toBe(30);
  });

  test('a return reduces the delivered quantity', () => {
    expect(
      computeKitQuantities({
        moves: [
          move(),
          move({ id: 2n, quantity: 10, isIncoming: false, isOutgoing: true, toRefund: true }),
        ],
        productId: KIT,
        kitQty: 30,
        kitBom,
        phantomBomsByProduct: phantomBoms,
        productUnitDigits: 2,
        resolveProductUom,
      }),
    ).toBe(18);
  });

  test('a component without any move yields zero', () => {
    expect(
      computeKitQuantities({
        moves: [],
        productId: KIT,
        kitQty: 30,
        kitBom,
        phantomBomsByProduct: phantomBoms,
        productUnitDigits: 2,
        resolveProductUom,
      }),
    ).toBe(0);
  });

  test('the lowest component ratio wins and is floored', () => {
    // Two components: one allows 3 kits, the other 2.9 -> 2 kits.
    const secondLine = bomLine({ id: 3000n, productId: 13n, productQty: 1 });
    const bom: BomRef = { id: 101n, productQty: 1, uom: unit, lines: [componentLine, secondLine] };
    const result = computeKitQuantities({
      moves: [move({ quantity: 3 }), move({ id: 2n, bomLineId: secondLine.id, quantity: 2.9 })],
      productId: KIT,
      kitQty: 1,
      kitBom: bom,
      phantomBomsByProduct: new Map(),
      productUnitDigits: 2,
      resolveProductUom,
    });
    expect(result).toBe(2);
  });
});

describe('computeKitQuantitiesFromMoves (purchase.py:59-70)', () => {
  const base = {
    moves: [move()],
    productId: KIT,
    productUomQty: 30,
    lineUom: unit,
    kitBom,
    phantomBomsByProduct: phantomBoms,
    productUnitDigits: 2,
    resolveProductUom,
  };

  test('only done moves outside inventory count', () => {
    expect(computeKitQuantitiesFromMoves(base)).toBe(30);
    expect(computeKitQuantitiesFromMoves({ ...base, moves: [move({ state: 'assigned' })] })).toBe(
      0,
    );
    expect(
      computeKitQuantitiesFromMoves({ ...base, moves: [move({ locationDestUsage: 'inventory' })] }),
    ).toBe(0);
  });

  test('the line quantity is converted to the kit BoM UoM before exploding', () => {
    // 1 unit is 0.08 dozen, rounded UP to 0.09. The nested explosion then
    // yields 0.15 component per kit, so 5 components count as 3 kits. Without
    // the conversion the exploded quantity would round to 1.67 and only 2
    // kits would fit.
    const dozenKitBom: BomRef = { id: 300n, productQty: 1, uom: dozen, lines: [subKitLine] };
    expect(
      computeKitQuantitiesFromMoves({
        ...base,
        kitBom: dozenKitBom,
        productUomQty: 1,
        moves: [move({ quantity: 5 })],
      }),
    ).toBe(3);
  });
});

describe('computeKitMoveDestsInitialDemand (purchase.py:125-130)', () => {
  test('no kit BoM delegates to purchase_stock', () => {
    expect(
      computeKitMoveDestsInitialDemand({
        moves: [move()],
        productId: KIT,
        productQty: 1,
        kitBom: null,
        phantomBomsByProduct: phantomBoms,
        productUnitDigits: 2,
        resolveProductUom,
      }),
    ).toBeNull();
  });

  test('every destination move counts as incoming', () => {
    expect(
      computeKitMoveDestsInitialDemand({
        moves: [move({ picked: false, productQty: 4 })],
        productId: KIT,
        productQty: 1,
        kitBom,
        phantomBomsByProduct: phantomBoms,
        productUnitDigits: 2,
        resolveProductUom,
      }),
    ).toBe(4);
  });
});

describe('prepareQtyReceived (purchase.py:72-90)', () => {
  function line(overrides: Partial<QtyReceivedLineFacts> & { id: bigint }): QtyReceivedLineFacts {
    return {
      qtyReceivedMethod: 'stock_moves',
      state: 'purchase',
      companyId: 1n,
      productId: KIT,
      hasMoves: true,
      moves: [move()],
      productUomQty: 30,
      uom: unit,
      ...overrides,
    };
  }

  test('kit lines are replaced by kit quantities, other lines keep the base', () => {
    const kitLine = line({ id: 1n });
    const manualLine = line({ id: 2n, qtyReceivedMethod: 'manual', productId: 20n });
    const cancelLine = line({ id: 3n, state: 'cancel', productId: 21n });
    const noBomLine = line({ id: 4n, productId: 22n });
    const result = prepareQtyReceived({
      lines: [kitLine, manualLine, cancelLine, noBomLine],
      kitBomByCompanyProduct: new Map([[1n, new Map([[KIT, kitBom]])]]),
      phantomBomsByProduct: phantomBoms,
      baseInvoicedQties: new Map([
        [1n, 0],
        [2n, 5],
        [3n, 0],
        [4n, 7],
      ]),
      productUnitDigits: 2,
      resolveProductUom,
    });
    expect(result.get(1n)).toBe(30);
    expect(result.get(2n)).toBe(5);
    expect(result.get(3n)).toBe(0);
    expect(result.get(4n)).toBe(7);
  });
});

describe('kit filters', () => {
  test('purchase incoming keeps a refunded return, outgoing needs a refund', () => {
    expect(PURCHASE_KIT_FILTERS.includeIncoming?.(move({ originReturnedMoveId: 9n }))).toBe(false);
    expect(
      PURCHASE_KIT_FILTERS.includeIncoming?.(move({ originReturnedMoveId: 9n, toRefund: true })),
    ).toBe(true);
    expect(PURCHASE_KIT_FILTERS.includeOutgoing?.(move({ isOutgoing: true }))).toBe(false);
    expect(PURCHASE_KIT_FILTERS.includeOutgoing?.(move({ isOutgoing: true, toRefund: true }))).toBe(
      true,
    );
  });

  test('move destinations take every move as incoming', () => {
    expect(MOVE_DESTS_KIT_FILTERS.includeIncoming?.(move())).toBe(true);
    expect(MOVE_DESTS_KIT_FILTERS.includeOutgoing?.(move())).toBe(false);
  });
});
