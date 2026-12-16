// Odoo 20 source: odoo-old/addons/purchase_stock/models/product.py
// (:164-336). test_purchase_order_suggest.py and test_replenish_wizard.py
// cover the supplier paths; the cases here are derived from the cited source
// lines.
import { describe, expect, test } from 'bun:test';

import {
  accumulatePurchaseLineQuantityInProgress,
  computeLastPurchaseDate,
  computeShowSetSupplierButton,
  computeSupplierDisplayName,
  formatSellerInfoDisplayName,
  planSetSupplier,
} from '../index';

const uom = (id: bigint, factor: number) => ({ id, factor });

describe('accumulatePurchaseLineQuantityInProgress (_get_quantity_in_progress, product.py:164-185)', () => {
  test('groups add to their location and its warehouse', () => {
    const result = accumulatePurchaseLineQuantityInProgress({
      currentByProductLocation: new Map(),
      currentByProductWarehouse: new Map(),
      groups: [
        {
          productId: 1n,
          uom: uom(1n, 1),
          orderpointLocation: { id: 10n, warehouseId: 2n },
          forecastedLocation: { id: 11n, warehouseId: 2n },
          pickingTypeDestLocation: { id: 12n, warehouseId: 3n },
          productUom: uom(1n, 1),
          productQtySum: 5,
        },
        {
          productId: 1n,
          uom: uom(1n, 1),
          orderpointLocation: null,
          forecastedLocation: null,
          pickingTypeDestLocation: { id: 12n, warehouseId: 3n },
          productUom: uom(1n, 1),
          productQtySum: 2,
        },
      ],
    });
    expect(result.byProductLocation.get(1n)).toEqual(
      new Map([
        [10n, 5],
        [12n, 2],
      ]),
    );
    expect(result.byProductWarehouse.get(1n)).toEqual(
      new Map([
        [2n, 5],
        [3n, 2],
      ]),
    );
  });

  test('the quantity converts to the product UoM without rounding', () => {
    const result = accumulatePurchaseLineQuantityInProgress({
      currentByProductLocation: new Map(),
      currentByProductWarehouse: new Map(),
      groups: [
        {
          productId: 1n,
          uom: uom(2n, 3),
          orderpointLocation: { id: 10n, warehouseId: null },
          forecastedLocation: null,
          pickingTypeDestLocation: { id: 12n, warehouseId: null },
          productUom: uom(1n, 1),
          productQtySum: 1,
        },
      ],
    });
    expect(result.byProductLocation.get(1n)?.get(10n)).toBe(3);
  });
});

describe('computeLastPurchaseDate (_compute_last_purchase_date, product.py:263-279)', () => {
  test('the most recent purchase of a variant from the supplier partner', () => {
    expect(
      computeLastPurchaseDate({
        supplierPartnerId: 1n,
        templateVariantIds: [10n, 11n],
        purchases: [
          { partnerId: 2n, dateOrder: new Date('2026-02-01'), productIds: [10n] },
          { partnerId: 1n, dateOrder: new Date('2026-01-15'), productIds: [99n] },
          { partnerId: 1n, dateOrder: new Date('2026-01-10'), productIds: [11n] },
          { partnerId: 1n, dateOrder: new Date('2025-12-01'), productIds: [10n] },
        ],
      }),
    ).toEqual(new Date('2026-01-10'));
  });

  test('no match is null', () => {
    expect(
      computeLastPurchaseDate({ supplierPartnerId: 1n, templateVariantIds: [10n], purchases: [] }),
    ).toBeNull();
  });
});

describe('computeShowSetSupplierButton (_compute_show_set_supplier_button, product.py:281-290)', () => {
  test('hidden on the orderpoint chosen supplier', () => {
    expect(computeShowSetSupplierButton({ orderpointSupplierId: 5n, supplierId: 5n })).toBe(false);
    expect(computeShowSetSupplierButton({ orderpointSupplierId: 5n, supplierId: 6n })).toBe(true);
    expect(computeShowSetSupplierButton({ orderpointSupplierId: null, supplierId: 6n })).toBe(true);
  });
});

describe('computeSupplierDisplayName (_compute_display_name, product.py:292-299)', () => {
  const input = {
    useSimplifiedSupplierName: false,
    currentDisplayName: 'Vendor',
    partnerDisplayName: 'Vendor',
    minQty: 2,
    uomName: 'Units',
    formattedPrice: '$ 10.00',
  };

  test('the default name includes the minimum quantity and price', () => {
    expect(computeSupplierDisplayName(input)).toBe('Vendor (2 Units - $ 10.00)');
  });

  test('the simplified name keeps the generic one', () => {
    expect(computeSupplierDisplayName({ ...input, useSimplifiedSupplierName: true })).toBe(
      'Vendor',
    );
  });
});

describe('formatSellerInfoDisplayName (_get_seller_info_display_name, product.py:301-305)', () => {
  test('the seller information is formatted, empty when absent', () => {
    expect(
      formatSellerInfoDisplayName(
        { partnerDisplayName: 'Vendor', minQty: 2, uomName: 'Units', price: 10 },
        (price) => `$${price.toFixed(2)}`,
      ),
    ).toBe('Vendor (2 Units - $10.00)');
    expect(formatSellerInfoDisplayName(null, String)).toBe('');
  });
});

describe('planSetSupplier (action_set_supplier, product.py:307-336)', () => {
  const base = {
    orderpointSupplierId: null,
    supplierId: 5n,
    orderpointRuleActions: ['buy'],
    defaultBuyRouteId: 2n,
    supplierMinQty: 2,
    orderpointProductUom: uom(1n, 1),
    supplierUom: uom(2n, 3),
    qtyToOrder: 1,
    digits: 2,
    replenishId: null,
  };

  test('the supplier is set and the quantity raised to its minimum', () => {
    expect(planSetSupplier(base)).toEqual({
      routeId: null,
      supplierId: 5n,
      qtyToOrder: 6,
      openReplenishId: null,
    });
  });

  test('a buy route is set when the orderpoint has no buy rule', () => {
    expect(planSetSupplier({ ...base, orderpointRuleActions: ['pull'] }).routeId).toBe(2n);
  });

  test('a replenish wizard in context is opened', () => {
    expect(planSetSupplier({ ...base, replenishId: 9n }).openReplenishId).toBe(9n);
  });
});
