// Odoo 20 source: odoo-old/addons/purchase_stock/models/purchase_order_line.py
// (:187-300, :453-464) and odoo-old/addons/stock/models/product.py:1383-1394.
// The stock move cases follow purchase_stock/tests/test_create_picking.py
// (:179, :397, :725-736) and test_purchase_order.py (:568-597); the rest are
// derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  adjustUomQuantities,
  classifyOutgoingIncomingMoves,
  computeMoveDestsInitialDemand,
  computeQtyProcurement,
  computeStockMovePriceUnit,
  prepareStockMoves,
} from '../index';

import type { ChainMoveFacts, MoveDest } from '../index';

const uom = (id: bigint, factor: number) => ({ id, factor });
const unit = uom(1n, 1);
const dozen = uom(2n, 12);

describe('adjustUomQuantities (_adjust_uom_quantities, stock/models/product.py:1383-1394)', () => {
  test('without propagate_uom the quantity is converted to the quant UoM', () => {
    expect(
      adjustUomQuantities({
        qty: 2,
        lineUom: dozen,
        quantUom: unit,
        propagateUom: false,
        digits: 2,
      }),
    ).toEqual({ quantity: 24, uom: unit });
  });

  test('with propagate_uom the line UoM is kept and the quantity rounded', () => {
    expect(
      adjustUomQuantities({
        qty: 2,
        lineUom: dozen,
        quantUom: unit,
        propagateUom: true,
        digits: 2,
      }),
    ).toEqual({ quantity: 2, uom: dozen });
  });
});

describe('computeMoveDestsInitialDemand (_get_move_dests_initial_demand, purchase_order_line.py:227-230)', () => {
  const dest = (overrides: Partial<MoveDest> = {}): MoveDest => ({
    state: 'assigned',
    locationDestUsage: 'internal',
    productQty: 4,
    ...overrides,
  });

  test('the demand of open destination moves is converted to the line UoM', () => {
    expect(
      computeMoveDestsInitialDemand({
        moveDests: [dest(), dest({ productQty: 2 })],
        productUom: unit,
        lineUom: dozen,
        digits: 2,
      }),
    ).toBe(0.5);
  });

  test('cancelled moves and returns to the supplier are excluded', () => {
    expect(
      computeMoveDestsInitialDemand({
        moveDests: [dest({ state: 'cancel' }), dest({ locationDestUsage: 'supplier' })],
        productUom: unit,
        lineUom: unit,
        digits: 2,
      }),
    ).toBe(0);
  });
});

describe('prepareStockMoves (_prepare_stock_moves, purchase_order_line.py:232-263)', () => {
  const base = {
    productType: 'consu',
    productQty: 10,
    qtyProcurement: 0,
    productUom: unit,
    lineUom: unit,
    digits: 2,
    priceUnit: 5,
    propagateUom: false,
  };
  const dest: MoveDest = { state: 'assigned', locationDestUsage: 'internal', productQty: 4 };

  test('a non-consumable product gets no move', () => {
    expect(prepareStockMoves({ ...base, productType: 'service', moveDests: [] })).toEqual([]);
  });

  test('without destination moves the whole quantity becomes one extra move', () => {
    // test_purchase_order.py:568-597: validating part of a receipt creates extra moves.
    expect(prepareStockMoves({ ...base, qtyProcurement: 2, moveDests: [] })).toEqual([
      { pickingId: null, priceUnit: 5, productUomQty: 8, uom: unit, attachToDest: false },
    ]);
  });

  test('a destination demand above procured quantity attaches a move and pushes the rest', () => {
    expect(
      prepareStockMoves({ ...base, productQty: 10, qtyProcurement: 2, moveDests: [dest] }),
    ).toEqual([
      { pickingId: null, priceUnit: 5, productUomQty: 2, uom: unit, attachToDest: true },
      { pickingId: null, priceUnit: 5, productUomQty: 6, uom: unit, attachToDest: false },
    ]);
  });

  test('a fully procured quantity adds no move', () => {
    expect(prepareStockMoves({ ...base, productQty: 4, qtyProcurement: 4, moveDests: [] })).toEqual(
      [],
    );
  });
});

describe('computeStockMovePriceUnit (_get_stock_move_price_unit, purchase_order_line.py:265-288)', () => {
  const tax = {
    id: 1,
    sequence: 1,
    amount: 10,
    amountType: 'percent' as const,
    includeBaseAmount: false,
    repartitionLines: [
      {
        id: 1,
        factorPercent: 100,
        repartitionType: 'base' as const,
        documentType: 'invoice' as const,
      },
      {
        id: 2,
        factorPercent: 100,
        repartitionType: 'tax' as const,
        documentType: 'invoice' as const,
        accountId: 'tax-account',
      },
    ],
  };

  test('the discounted price is used', () => {
    expect(
      computeStockMovePriceUnit({
        priceUnit: 100,
        discount: 10,
        productQty: 1,
        taxIds: [],
        currencyRounding: 0.01,
        lineUom: unit,
        productUom: unit,
      }),
    ).toBe(90);
  });

  test('taxes give the untaxed amount per unit', () => {
    // test_create_picking.py:725-736: the move price follows the PO line price.
    expect(
      computeStockMovePriceUnit({
        priceUnit: 100,
        discount: 0,
        productQty: 2,
        taxIds: [tax],
        currencyRounding: 0.01,
        lineUom: unit,
        productUom: unit,
      }),
    ).toBe(100);
  });

  test('the line UoM price is converted to the product UoM', () => {
    expect(
      computeStockMovePriceUnit({
        priceUnit: 120,
        discount: 0,
        productQty: 1,
        taxIds: [],
        currencyRounding: 0.01,
        lineUom: dozen,
        productUom: unit,
      }),
    ).toBe(10);
  });

  test('the currency conversion is applied last', () => {
    expect(
      computeStockMovePriceUnit({
        priceUnit: 100,
        discount: 0,
        productQty: 1,
        taxIds: [],
        currencyRounding: 0.01,
        lineUom: unit,
        productUom: unit,
        convertCurrency: (price) => price * 2,
      }),
    ).toBe(200);
  });
});

describe('computeQtyProcurement (_get_qty_procurement, purchase_order_line.py:290-300)', () => {
  const move = (
    overrides: Partial<{
      state: string;
      quantity: number;
      productUomQty: number;
      uom: typeof unit;
    }> = {},
  ) => ({
    state: 'assigned',
    quantity: 0,
    productUomQty: 5,
    uom: unit,
    ...overrides,
  });

  test('incoming demand adds and outgoing demand subtracts', () => {
    expect(
      computeQtyProcurement({
        outgoing: [move()],
        incoming: [move({ productUomQty: 7 })],
        lineUom: unit,
        digits: 2,
      }),
    ).toBe(2);
  });

  test('a done move counts its actual quantity, in the line UoM', () => {
    expect(
      computeQtyProcurement({
        outgoing: [],
        incoming: [move({ state: 'done', quantity: 1, uom: dozen })],
        lineUom: unit,
        digits: 2,
      }),
    ).toBe(12);
  });
});

describe('classifyOutgoingIncomingMoves (_get_outgoing_incoming_moves, purchase_order_line.py:453-464)', () => {
  const move = (overrides: Partial<ChainMoveFacts> = {}): ChainMoveFacts & { id: bigint } => ({
    id: 1n,
    state: 'assigned',
    productId: 10n,
    locationDestUsage: 'internal',
    isPurchaseReturn: false,
    toRefund: false,
    originReturnedMoveId: null,
    ...overrides,
  });

  test('a refunded purchase return is outgoing', () => {
    const result = classifyOutgoingIncomingMoves(
      [move({ isPurchaseReturn: true, toRefund: true, originReturnedMoveId: 2n })],
      10n,
    );
    expect(result.outgoing.map((entry) => entry.id)).toEqual([1n]);
    expect(result.incoming).toEqual([]);
  });

  test('an incoming move with no origin is incoming', () => {
    const result = classifyOutgoingIncomingMoves([move()], 10n);
    expect(result.incoming.map((entry) => entry.id)).toEqual([1n]);
    expect(result.outgoing).toEqual([]);
  });

  test('a move to a supplier is neither', () => {
    const result = classifyOutgoingIncomingMoves([move({ locationDestUsage: 'supplier' })], 10n);
    expect(result).toEqual({ outgoing: [], incoming: [] });
  });

  test('cancelled moves, inventory destinations and other products are skipped', () => {
    const result = classifyOutgoingIncomingMoves(
      [
        move({ state: 'cancel' }),
        move({ locationDestUsage: 'inventory' }),
        move({ productId: 20n }),
      ],
      10n,
    );
    expect(result).toEqual({ outgoing: [], incoming: [] });
  });
});
