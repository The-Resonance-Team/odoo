import { describe, expect, test } from 'bun:test';

import {
  buildExistingLotsDomain,
  buildProcurementValues,
  formatExistingLots,
  computeProcurementDeadline,
  computeProductCost,
  groupTrackedLinesByProduct,
  normalizePackLotCommands,
  refundPackLotValues,
  selectMovesForProduct,
  SHOULD_UPDATE_QUANTITY_ON_PRODUCT,
  shouldProcureLine,
} from '../index';

describe('_get_product_cost (pos_order_line.py:168-183)', () => {
  const base = {
    hasMoves: true,
    isStorableFifoAvco: true,
    productCost: 7,
    costCurrencyIsZero: false,
    valuedQtySum: 2,
    refundedLine: null,
    standardPrice: 5,
  };

  test('delegates to the base implementation without moves or for other products', () => {
    expect(computeProductCost({ ...base, hasMoves: false })).toBeNull();
    expect(computeProductCost({ ...base, isStorableFifoAvco: false })).toBeNull();
  });

  test('keeps the move price when it is valued', () => {
    expect(computeProductCost(base)).toBe(7);
  });

  test('a zero cost on zero-valued moves falls back to the refunded line unit cost', () => {
    expect(
      computeProductCost({
        ...base,
        productCost: 0,
        costCurrencyIsZero: true,
        valuedQtySum: 0,
        refundedLine: { totalCost: 9, qty: 3 },
      }),
    ).toBe(3);
  });

  test('the same fallback uses the standard price without a refunded line', () => {
    expect(
      computeProductCost({ ...base, productCost: 0, costCurrencyIsZero: true, valuedQtySum: 0 }),
    ).toBe(5);
  });

  test('a zero cost with valued moves is kept', () => {
    expect(
      computeProductCost({ ...base, productCost: 0, costCurrencyIsZero: true, valuedQtySum: 1 }),
    ).toBe(0);
  });
});

describe('pos.order.line.write pack lot commands (pos_order_line.py:21-27)', () => {
  test('server_id becomes the record id and is removed', () => {
    expect(normalizePackLotCommands([[0, 0, { server_id: 5, lot_name: 'L1' }]])).toEqual([
      [0, 5, { lot_name: 'L1' }],
    ]);
  });

  test('commands without a truthy server_id are untouched', () => {
    const plain: [number, number, Record<string, unknown>] = [1, 3, { lot_name: 'L2' }];
    const zero: [number, number, Record<string, unknown>] = [
      1,
      4,
      { server_id: 0, lot_name: 'L3' },
    ];
    expect(normalizePackLotCommands([plain, zero])).toEqual([plain, zero]);
  });
});

describe('_prepare_procurement_values (pos_order_line.py:77-103)', () => {
  test('a shipping date becomes UTC midnight, otherwise the order date is kept', () => {
    expect(
      computeProcurementDeadline({
        shippingDate: '2026-12-17',
        dateOrder: '2026-12-01 08:00:00',
        utcOffsetMinutes: 120,
      }),
    ).toBe('2026-12-16 22:00:00');
    expect(
      computeProcurementDeadline({
        shippingDate: null,
        dateOrder: '2026-12-01 08:00:00',
        utcOffsetMinutes: 120,
      }),
    ).toBe('2026-12-01 08:00:00');
  });

  test('the procurement values carry the deadline twice plus route, warehouse, partner, company and references', () => {
    expect(
      buildProcurementValues({
        deadline: '2026-12-16 22:00:00',
        routeIds: [4],
        warehouseId: null,
        partnerId: 8,
        companyId: 1,
        referenceIds: [2, 3],
      }),
    ).toEqual({
      date_planned: '2026-12-16 22:00:00',
      date_deadline: '2026-12-16 22:00:00',
      route_ids: [4],
      warehouse_id: false,
      partner_id: 8,
      company_id: 1,
      reference_ids: [2, 3],
    });
  });

  test('_launch_stock_rule_from_pos_order_lines only procures consumables with quantity', () => {
    expect(shouldProcureLine({ productType: 'consu', qtyIsZero: false })).toBe(true);
    expect(shouldProcureLine({ productType: 'consu', qtyIsZero: true })).toBe(false);
    expect(shouldProcureLine({ productType: 'service', qtyIsZero: false })).toBe(false);
  });
});

describe('_launch_stock_rule_from_pos_order_lines tracked grouping (pos_order_line.py:105-146)', () => {
  test('groups lines by product in first-seen order', () => {
    const groups = groupTrackedLinesByProduct([
      { productId: 2, id: 10 },
      { productId: 1, id: 11 },
      { productId: 2, id: 12 },
    ]);
    expect([...groups.keys()]).toEqual([2, 1]);
    expect(groups.get(2)).toEqual([10, 12]);
    expect(groups.get(1)).toEqual([11]);
  });
});

describe('get_existing_lots domain and result (pos_order_line.py:29-69)', () => {
  test('the domain matches company or none, product, source child locations, positive qty and a lot', () => {
    expect(buildExistingLotsDomain({ companyId: 3, productId: 5, locationIds: [7, 8] })).toEqual([
      '|',
      ['company_id', '=', false],
      ['company_id', '=', 3],
      ['product_id', '=', 5],
      ['location_id', 'in', [7, 8]],
      ['quantity', '>', 0],
      ['lot_id', '!=', false],
    ]);
  });

  test('rows keep real lots with their summed quantity and optional expiration date', () => {
    const groups = [
      { lotId: null, lotName: '', totalQuantity: 9 },
      { lotId: 2, lotName: 'A', totalQuantity: 3, expirationDate: '2026-01-01' },
      { lotId: 4, lotName: 'B', totalQuantity: 1, expirationDate: null },
    ];
    expect(formatExistingLots(groups, true)).toEqual([
      { id: 2, name: 'A', product_qty: 3, expiration_date: '2026-01-01' },
      { id: 4, name: 'B', product_qty: 1, expiration_date: false },
    ]);
    expect(formatExistingLots(groups, false).map((lot) => lot.expiration_date)).toEqual([
      false,
      false,
    ]);
  });
});

describe('_get_stock_moves_to_consider and _should_update_quantity_on_product (pos_order_line.py:113-115,156-158)', () => {
  test('only the moves of the product are considered', () => {
    expect(
      selectMovesForProduct(
        [
          { id: 1, productId: 5 },
          { id: 2, productId: 6 },
        ],
        5,
      ),
    ).toEqual([{ id: 1, productId: 5 }]);
  });

  test('PoS stock never updates the product quantity itself', () => {
    expect(SHOULD_UPDATE_QUANTITY_ON_PRODUCT).toBe(false);
  });
});

describe('_prepare_refund_data (pos_order_line.py:160-166)', () => {
  test('the refund copies the pack lot names without their ids', () => {
    expect(refundPackLotValues([{ lotName: 'L1' }, { lotName: 'L2' }])).toEqual([
      { lot_name: 'L1' },
      { lot_name: 'L2' },
    ]);
  });
});
