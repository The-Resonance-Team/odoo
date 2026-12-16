// Odoo 20 source: odoo-old/addons/sale_stock/models/stock.py.
// Odoo cases: sale_stock/tests/test_sale_stock.py (extra lines on delivery,
// return data) and test_return_order.py (returnable quantities).
import { describe, expect, test } from 'bun:test';

import {
  computeDescriptionPicking,
  computeMergeMovesDistinctFields,
  computeOrderPartnerId,
  computeOriginCompanyId,
  computePackagingUomId,
  planSaleLineReassignment,
  prepareSaleLineFromMove,
  selectMoveProcurementSaleValues,
  shouldClearSaleLineOnProductChange,
} from '../index';

import type { SaleLineFromMoveInput } from '../index';

describe('computeOriginCompanyId (_compute_origin_company_id, stock.py:39-45)', () => {
  test('a sale line of another company becomes the origin company', () => {
    expect(
      computeOriginCompanyId({
        saleLineCompanyId: 2n,
        moveCompanyId: 1n,
        currentOriginCompanyId: 1n,
      }),
    ).toBe(2n);
  });

  test('otherwise the super() company is kept', () => {
    expect(
      computeOriginCompanyId({
        saleLineCompanyId: 1n,
        moveCompanyId: 1n,
        currentOriginCompanyId: 1n,
      }),
    ).toBe(1n);
    expect(
      computeOriginCompanyId({
        saleLineCompanyId: null,
        moveCompanyId: 1n,
        currentOriginCompanyId: 3n,
      }),
    ).toBe(3n);
  });
});

describe('computeOrderPartnerId (_compute_order_partner_id, stock.py:46-50)', () => {
  test('a sale line of another company brings its company partner', () => {
    expect(
      computeOrderPartnerId({
        saleLineCompanyId: 2n,
        moveCompanyId: 1n,
        saleLineCompanyPartnerId: 8n,
        currentOrderPartnerId: 7n,
      }),
    ).toBe(8n);
  });

  test('otherwise the super() partner is kept', () => {
    expect(
      computeOrderPartnerId({
        saleLineCompanyId: 1n,
        moveCompanyId: 1n,
        saleLineCompanyPartnerId: 8n,
        currentOrderPartnerId: 7n,
      }),
    ).toBe(7n);
  });
});

describe('computePackagingUomId (_compute_packaging_uom_id, stock.py:76-82)', () => {
  test('the sale line UoM is the move packaging UoM', () => {
    expect(computePackagingUomId(4n)).toBe(4n);
    expect(computePackagingUomId(null)).toBeNull();
  });
});

describe('computeDescriptionPicking (_compute_description_picking, stock.py:83-91)', () => {
  const base = {
    hasSaleLine: true,
    manualDescription: false,
    currentDescription: 'Fragile',
    productDisplayName: 'Chair',
    multilineDescription: 'Chair\nBlue',
  };

  test('the sale description prefixes the picking description', () => {
    // test_move_description (test_sale_stock.py:2272-2306).
    expect(computeDescriptionPicking(base)).toBe('Chair\nBlue\nFragile');
  });

  test('the product placeholder is dropped when there is a multiline description', () => {
    expect(computeDescriptionPicking({ ...base, currentDescription: 'Chair' })).toBe('Chair\nBlue');
  });

  test('a manual description or no sale line is kept unchanged', () => {
    expect(computeDescriptionPicking({ ...base, manualDescription: true })).toBe('Fragile');
    expect(computeDescriptionPicking({ ...base, hasSaleLine: false })).toBe('Fragile');
  });
});

describe('prepareSaleLineFromMove (_action_synch_order/_action_done, stock.py:93-147, 310-355)', () => {
  const base: SaleLineFromMoveInput = {
    moveId: 1n,
    saleOrderId: 10n,
    hasSaleLine: false,
    picked: true,
    locationDestUsage: 'customer',
    locationUsage: 'internal',
    hasMoveDest: false,
    toRefund: false,
    productId: 20n,
    name: 'Chair',
    quantity: 3,
    uomId: 30n,
    invoicePolicy: 'delivery',
    existingLinePriceUnit: 12.5,
    hasExistingLine: true,
    skipOnExistingLine: false,
    maxSequence: 4,
    createdCount: 0,
  };

  test('a new line for a delivered move takes the existing line price', () => {
    // test_13_delivered_qty (test_sale_stock.py:741-837).
    expect(prepareSaleLineFromMove(base)).toEqual({
      moveIds: [[4, 1n, 0]],
      name: 'Chair',
      orderId: 10n,
      productId: 20n,
      productUomQty: 0,
      qtyDelivered: 3,
      productUomId: 30n,
      priceUnit: 12.5,
    });
  });

  test('an order policy line gets a zero price and a return a negative quantity', () => {
    expect(
      prepareSaleLineFromMove({
        ...base,
        invoicePolicy: 'order',
        locationUsage: 'customer',
        toRefund: true,
      }),
    ).toEqual({
      moveIds: [[4, 1n, 0]],
      name: 'Chair',
      orderId: 10n,
      productId: 20n,
      productUomQty: 0,
      qtyDelivered: -3,
      productUomId: 30n,
      priceUnit: 0,
    });
  });

  test('a new line goes after the order lines', () => {
    expect(
      prepareSaleLineFromMove({
        ...base,
        hasExistingLine: false,
        maxSequence: 4,
        createdCount: 2,
      })?.sequence,
    ).toBe(7);
  });

  test('the synch-order block links an existing line instead of creating one', () => {
    expect(prepareSaleLineFromMove({ ...base, skipOnExistingLine: true })).toBeNull();
    expect(
      prepareSaleLineFromMove({ ...base, skipOnExistingLine: true, hasExistingLine: false })
        ?.sequence,
    ).toBe(5);
  });

  test('no order, an existing sale line, an unpicked move or no delivery/return skips', () => {
    expect(prepareSaleLineFromMove({ ...base, saleOrderId: null })).toBeNull();
    expect(prepareSaleLineFromMove({ ...base, hasSaleLine: true })).toBeNull();
    expect(prepareSaleLineFromMove({ ...base, picked: false })).toBeNull();
    expect(prepareSaleLineFromMove({ ...base, hasMoveDest: true })).toBeNull();
  });

  test('a transit delivery counts as a delivery', () => {
    expect(prepareSaleLineFromMove({ ...base, locationDestUsage: 'transit' })?.qtyDelivered).toBe(
      3,
    );
  });
});

describe('computeMergeMovesDistinctFields (_prepare_merge_moves_distinct_fields, stock.py:148-151)', () => {
  test('sale_line_id is added to the base fields', () => {
    expect(computeMergeMovesDistinctFields(['product_id'])).toEqual(['product_id', 'sale_line_id']);
  });
});

describe('selectMoveProcurementSaleValues (_prepare_procurement_values, stock.py:205-212)', () => {
  test('the sale line and its analytic distribution when set', () => {
    expect(selectMoveProcurementSaleValues(5n, { account: 1 })).toEqual({
      saleLineId: 5n,
      analyticDistribution: { account: 1 },
    });
    expect(selectMoveProcurementSaleValues(5n, null)).toEqual({ saleLineId: 5n });
    expect(selectMoveProcurementSaleValues(null, null)).toEqual({});
  });
});

describe('planSaleLineReassignment (_reassign_sale_lines, stock.py:214-233)', () => {
  const moves = [
    { moveId: 1n, productId: 20n },
    { moveId: 2n, productId: 21n },
  ];
  const linesByProduct = new Map([
    [20n, [100n, 101n]],
    [22n, [102n]],
  ]);

  test('each move takes the first line of its product, or none', () => {
    expect(
      planSaleLineReassignment({
        currentOrderIds: [10n],
        targetOrderId: 11n,
        moves,
        lineIdsByProduct: linesByProduct,
      }),
    ).toEqual([
      { moveId: 1n, saleLineId: 100n },
      { moveId: 2n, saleLineId: null },
    ]);
  });

  test('without a target every move is cleared', () => {
    expect(
      planSaleLineReassignment({
        currentOrderIds: [10n],
        targetOrderId: null,
        moves,
        lineIdsByProduct: linesByProduct,
      }),
    ).toEqual([
      { moveId: 1n, saleLineId: null },
      { moveId: 2n, saleLineId: null },
    ]);
  });

  test('several current orders or the same order change nothing', () => {
    expect(
      planSaleLineReassignment({
        currentOrderIds: [10n, 11n],
        targetOrderId: 12n,
        moves,
        lineIdsByProduct: linesByProduct,
      }),
    ).toEqual([]);
    expect(
      planSaleLineReassignment({
        currentOrderIds: [10n],
        targetOrderId: 10n,
        moves,
        lineIdsByProduct: linesByProduct,
      }),
    ).toEqual([]);
  });
});

describe('shouldClearSaleLineOnProductChange (write, stock.py:197-203)', () => {
  test('a product change after draft clears the sale line', () => {
    expect(
      shouldClearSaleLineOnProductChange({
        hasSaleLine: true,
        productChanged: true,
        orderState: 'sale',
      }),
    ).toBe(true);
    expect(
      shouldClearSaleLineOnProductChange({
        hasSaleLine: true,
        productChanged: true,
        orderState: 'draft',
      }),
    ).toBe(false);
    expect(
      shouldClearSaleLineOnProductChange({
        hasSaleLine: false,
        productChanged: true,
        orderState: 'sale',
      }),
    ).toBe(false);
  });
});
