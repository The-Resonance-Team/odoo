// Odoo 20 source: odoo-old/addons/purchase_stock/models/stock.py
// (:194-380). test_reordering_rule.py covers the orderpoint buy paths; the
// cases here are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  accumulateOrderpointQuantityInProgress,
  computeDaysToOrder,
  computeEffectiveVendor,
  computeLotPurchaseOrders,
  computeShowSupplier,
  computeShowSupplyWarning,
  computeSupplierRoute,
  filterAvailableVendorOrderpoints,
  filterEffectiveVendorOrderpoints,
  getPoHistoryProductIds,
  selectDefaultRoute,
} from '../index';

const uom = (id: bigint, factor: number) => ({ id, factor });

describe('computeDaysToOrder (_compute_days_to_order, stock.py:194-205)', () => {
  test('a buy rule uses the company days to purchase', () => {
    expect(computeDaysToOrder({ daysToOrder: 3, companyDaysToPurchase: 7, hasBuyRule: true })).toBe(
      7,
    );
  });

  test('another rule keeps its value', () => {
    expect(
      computeDaysToOrder({ daysToOrder: 3, companyDaysToPurchase: 7, hasBuyRule: false }),
    ).toBe(3);
  });
});

describe('computeShowSupplier (_compute_show_supplier, stock.py:207-212)', () => {
  test('the effective route must be a buy route', () => {
    expect(computeShowSupplier({ effectiveRouteId: 2n, buyRouteIds: [1n, 2n] })).toBe(true);
    expect(computeShowSupplier({ effectiveRouteId: 3n, buyRouteIds: [1n, 2n] })).toBe(false);
    expect(computeShowSupplier({ effectiveRouteId: null, buyRouteIds: [1n] })).toBe(false);
  });
});

describe('computeSupplierRoute (_inverse_supplier_id, stock.py:214-218)', () => {
  test('a vendor without route gets the default buy route', () => {
    expect(computeSupplierRoute({ routeId: null, supplierId: 5n, defaultBuyRouteId: 2n })).toBe(2n);
  });

  test('an existing route or no vendor changes nothing', () => {
    expect(computeSupplierRoute({ routeId: 1n, supplierId: 5n, defaultBuyRouteId: 2n })).toBe(1n);
    expect(
      computeSupplierRoute({ routeId: null, supplierId: null, defaultBuyRouteId: 2n }),
    ).toBeNull();
  });
});

describe('computeEffectiveVendor (_compute_effective_vendor_id, stock.py:226-228)', () => {
  test('the set vendor wins, else the picked one', () => {
    expect(computeEffectiveVendor({ supplierPartnerId: 1n, defaultSupplierPartnerId: 2n })).toBe(
      1n,
    );
    expect(computeEffectiveVendor({ supplierPartnerId: null, defaultSupplierPartnerId: 2n })).toBe(
      2n,
    );
  });
});

describe('filterEffectiveVendorOrderpoints (_search_effective_vendor_id, stock.py:230-241)', () => {
  test('the vendor or the product history selects, then the effective vendor must match', () => {
    expect(
      filterEffectiveVendorOrderpoints({
        targetPartnerIds: [1n],
        poHistoryProductIds: new Set([20n]),
        orderpoints: [
          { id: 1n, vendorPartnerIds: [1n], productId: 10n, effectiveVendorId: 1n },
          { id: 2n, vendorPartnerIds: [], productId: 20n, effectiveVendorId: 1n },
          { id: 3n, vendorPartnerIds: [1n], productId: 10n, effectiveVendorId: 2n },
          { id: 4n, vendorPartnerIds: [], productId: 30n, effectiveVendorId: null },
        ],
      }),
    ).toEqual([1n, 2n]);
  });
});

describe('filterAvailableVendorOrderpoints (_search_available_vendor, stock.py:243-249)', () => {
  test('a product seller or the effective vendor can be the searched vendor', () => {
    expect(
      filterAvailableVendorOrderpoints({
        vendorPartnerIds: [1n],
        orderpoints: [
          { id: 1n, sellerPartnerIds: [1n], effectiveVendorId: null },
          { id: 2n, sellerPartnerIds: [], effectiveVendorId: 1n },
          { id: 3n, sellerPartnerIds: [2n], effectiveVendorId: 2n },
        ],
      }),
    ).toEqual([1n, 2n]);
  });
});

describe('getPoHistoryProductIds (_get_po_history_product_ids, stock.py:251-257)', () => {
  const lines = [
    {
      productId: 10n,
      orderPartnerId: 1n,
      state: 'purchase',
      dateApprove: new Date('2026-01-01'),
      companyId: 1n,
    },
    {
      productId: 20n,
      orderPartnerId: 1n,
      state: 'draft',
      dateApprove: new Date('2026-01-01'),
      companyId: 1n,
    },
    { productId: 30n, orderPartnerId: 1n, state: 'purchase', dateApprove: null, companyId: 1n },
    {
      productId: 40n,
      orderPartnerId: 1n,
      state: 'purchase',
      dateApprove: new Date('2026-01-01'),
      companyId: 2n,
    },
    {
      productId: 50n,
      orderPartnerId: 9n,
      state: 'purchase',
      dateApprove: new Date('2026-01-01'),
      companyId: 1n,
    },
  ];

  test('only confirmed approved lines of the partner in the companies count', () => {
    expect(getPoHistoryProductIds({ lines, targetPartnerIds: [1n], companyIds: [1n] })).toEqual(
      new Set([10n]),
    );
  });

  test('the partner match can follow the child_of hierarchy', () => {
    expect(
      getPoHistoryProductIds({
        lines,
        targetPartnerIds: [1n],
        companyIds: [1n],
        isPartnerChildOf: (partnerId) => partnerId === 1n || partnerId === 9n,
      }),
    ).toEqual(new Set([10n, 50n]));
  });
});

describe('computeShowSupplyWarning (_compute_show_supply_warning, stock.py:259-265)', () => {
  test('a buy orderpoint without warning warns without vendor or confirmed purchase', () => {
    const base = {
      hasBuyRule: true,
      currentShowSupplyWarning: false,
      superShowSupplyWarning: false,
    };
    expect(
      computeShowSupplyWarning({ ...base, hasVendor: false, hasConfirmedPurchase: false }),
    ).toBe(true);
    expect(
      computeShowSupplyWarning({ ...base, hasVendor: true, hasConfirmedPurchase: false }),
    ).toBe(false);
    expect(
      computeShowSupplyWarning({ ...base, hasVendor: false, hasConfirmedPurchase: true }),
    ).toBe(false);
  });

  test('otherwise the generic value is kept', () => {
    expect(
      computeShowSupplyWarning({
        hasBuyRule: true,
        currentShowSupplyWarning: true,
        hasVendor: false,
        hasConfirmedPurchase: false,
        superShowSupplyWarning: false,
      }),
    ).toBe(false);
    expect(
      computeShowSupplyWarning({
        hasBuyRule: false,
        currentShowSupplyWarning: false,
        hasVendor: false,
        hasConfirmedPurchase: false,
        superShowSupplyWarning: true,
      }),
    ).toBe(true);
  });
});

describe('selectDefaultRoute (_get_default_route, stock.py:282-291)', () => {
  test('a seller or confirmed purchase picks the first buy route', () => {
    expect(
      selectDefaultRoute({
        forceAction: 'buy',
        hasSellerOrConfirmedPurchase: true,
        buyRouteIds: [2n, 3n],
        superRouteId: 9n,
      }),
    ).toEqual({ routeId: 2n, useSuper: false });
  });

  test('a forced action without seller gives an empty route', () => {
    expect(
      selectDefaultRoute({
        forceAction: 'buy',
        hasSellerOrConfirmedPurchase: false,
        buyRouteIds: [],
        superRouteId: 9n,
      }),
    ).toEqual({ routeId: null, useSuper: false });
  });

  test('without forced action the generic route applies', () => {
    expect(
      selectDefaultRoute({
        forceAction: null,
        hasSellerOrConfirmedPurchase: false,
        buyRouteIds: [],
        superRouteId: 9n,
      }),
    ).toEqual({ routeId: 9n, useSuper: true });
    expect(
      selectDefaultRoute({
        forceAction: 'manufacture',
        hasSellerOrConfirmedPurchase: true,
        buyRouteIds: [2n],
        superRouteId: 9n,
      }),
    ).toEqual({ routeId: 9n, useSuper: true });
  });
});

describe('accumulateOrderpointQuantityInProgress (_quantity_in_progress, stock.py:354-362)', () => {
  test('the incoming quantity is converted to the orderpoint UoM without rounding', () => {
    const result = accumulateOrderpointQuantityInProgress({
      currentByOrderpoint: new Map([[1n, 2]]),
      qtyByProductLocation: new Map([[10n, new Map([[20n, 5]])]]),
      orderpoints: [
        { id: 1n, productId: 10n, locationId: 20n, productUom: uom(1n, 1), uom: uom(2n, 3) },
        { id: 2n, productId: 10n, locationId: 30n, productUom: uom(1n, 1), uom: uom(1n, 1) },
      ],
    });
    expect(result.get(1n)).toBeCloseTo(2 + 5 / 3);
    expect(result.get(2n)).toBe(0);
  });
});

describe('computeLotPurchaseOrders (_compute_purchase_order_ids, stock.py:371-380)', () => {
  test('received move lines give their purchase orders, deduplicated', () => {
    expect(
      computeLotPurchaseOrders({
        lotIds: [1n, 2n],
        moveLines: [
          { lotId: 1n, pickingLocationUsage: 'supplier', purchaseOrderId: 7n },
          { lotId: 1n, pickingLocationUsage: 'transit', purchaseOrderId: 7n },
          { lotId: 1n, pickingLocationUsage: 'supplier', purchaseOrderId: 8n },
          { lotId: 1n, pickingLocationUsage: 'internal', purchaseOrderId: 9n },
          { lotId: 2n, pickingLocationUsage: 'internal', purchaseOrderId: 7n },
        ],
      }),
    ).toEqual(
      new Map([
        [1n, [7n, 8n]],
        [2n, []],
      ]),
    );
  });
});
