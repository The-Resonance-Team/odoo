// Odoo 20 source: odoo-old/addons/sale_stock/models/sale_order.py.
// Odoo cases: sale_stock/tests/test_sale_stock.py (warehouse warnings) and
// test_sale_order_dates.py (delivery dates).
import { describe, expect, test } from 'bun:test';

import {
  checkWarehouse,
  computeDeliveryDate,
  computeInvoiceDeliveryDate,
  computePartnerShippingWarning,
  computeWarehouseId,
  isPortalReturnAllowed,
  selectExpectedDate,
  shouldClearDeliveryPartnerCompany,
} from '../index';

const date = (iso: string): Date => new Date(iso);
describe('selectExpectedDate and computeDeliveryDate (sale_order.py:109-126)', () => {
  const early = date('2026-01-01T00:00:00Z');
  const late = date('2026-01-05T00:00:00Z');

  test('direct takes the minimum, any other policy the maximum', () => {
    expect(selectExpectedDate('direct', [late, early])).toEqual(early);
    expect(selectExpectedDate('one', [late, early])).toEqual(late);
  });

  test('no expected date stays empty', () => {
    expect(selectExpectedDate('one', [])).toBeNull();
  });

  test('the effective date replaces the delivery date when set', () => {
    expect(computeDeliveryDate(early, late)).toEqual(early);
    expect(computeDeliveryDate(null, late)).toEqual(late);
  });
});

describe('checkWarehouse (_check_warehouse, sale_order.py:129-150)', () => {
  const order = {
    state: 'sale',
    warehouseId: null,
    companyId: 1n,
    lines: [{ productType: 'consu', routeCompanyId: null, companyId: 1n }],
  };

  test('a confirmed order without warehouse where the company has one is an error', () => {
    expect(
      checkWarehouse({
        orders: [order],
        companyIdsWithWarehouse: [1n],
        otherCompanyWarehouseCompanyIds: [],
      }),
    ).toEqual({ error: 'warehouse-required', redirectWarningCompanyIds: [] });
  });

  test('without a warehouse in the company Odoo redirects to the warehouse settings', () => {
    // test_warehouse_redirect_warnings (test_sale_stock.py:2121-2158).
    expect(
      checkWarehouse({
        orders: [order],
        companyIdsWithWarehouse: [],
        otherCompanyWarehouseCompanyIds: [],
      }),
    ).toEqual({ error: null, redirectWarningCompanyIds: [1n] });
  });

  test('draft orders and non-consumable lines are skipped', () => {
    expect(
      checkWarehouse({
        orders: [
          { ...order, state: 'draft' },
          { ...order, lines: [{ productType: 'service', routeCompanyId: null, companyId: 1n }] },
        ],
        companyIdsWithWarehouse: [1n],
        otherCompanyWarehouseCompanyIds: [],
      }),
    ).toEqual({ error: null, redirectWarningCompanyIds: [] });
  });

  test('a route from another company needs that company to own a warehouse', () => {
    const crossOrder = {
      ...order,
      lines: [{ productType: 'consu', routeCompanyId: 2n, companyId: 1n }],
    };
    expect(
      checkWarehouse({
        orders: [crossOrder],
        companyIdsWithWarehouse: [1n],
        otherCompanyWarehouseCompanyIds: [],
      }),
    ).toEqual({ error: 'warehouse-other-company', redirectWarningCompanyIds: [] });
    expect(
      checkWarehouse({
        orders: [crossOrder],
        companyIdsWithWarehouse: [1n],
        otherCompanyWarehouseCompanyIds: [2n],
      }),
    ).toEqual({ error: null, redirectWarningCompanyIds: [] });
  });
});

describe('computeWarehouseId (_compute_warehouse_id, sale_order.py:215-225)', () => {
  test('a draft order takes the model default, else the user default', () => {
    expect(
      computeWarehouseId({
        state: 'draft',
        isNew: false,
        defaultWarehouseId: 1n,
        userDefaultWarehouseId: 2n,
      }),
    ).toEqual({ assigned: true, warehouseId: 1n });
    expect(
      computeWarehouseId({
        state: 'sent',
        isNew: false,
        defaultWarehouseId: null,
        userDefaultWarehouseId: 2n,
      }),
    ).toEqual({ assigned: true, warehouseId: 2n });
  });

  test('a new record is assigned even in another state', () => {
    expect(
      computeWarehouseId({
        state: 'sale',
        isNew: true,
        defaultWarehouseId: null,
        userDefaultWarehouseId: 3n,
      }),
    ).toEqual({ assigned: true, warehouseId: 3n });
  });

  test('a confirmed saved order keeps its warehouse', () => {
    expect(
      computeWarehouseId({
        state: 'sale',
        isNew: false,
        defaultWarehouseId: 1n,
        userDefaultWarehouseId: 2n,
      }),
    ).toEqual({ assigned: false, warehouseId: null });
  });
});

describe('computePartnerShippingWarning (_onchange_partner_shipping_id, sale_order.py:227-239)', () => {
  test('only open pickings with another partner warn', () => {
    expect(
      computePartnerShippingWarning(
        [
          { state: 'assigned', partnerId: 5n, name: 'WH/OUT/1' },
          { state: 'done', partnerId: 5n, name: 'WH/OUT/2' },
          { state: 'cancel', partnerId: 6n, name: 'WH/OUT/3' },
          { state: 'assigned', partnerId: 7n, name: 'WH/OUT/4' },
        ],
        5n,
      ),
    ).toEqual({ pickingNames: ['WH/OUT/4'] });
  });

  test('nothing to warn about gives no warning', () => {
    expect(
      computePartnerShippingWarning([{ state: 'done', partnerId: 5n, name: 'WH/OUT/1' }], 5n),
    ).toBeNull();
  });
});

describe('shouldClearDeliveryPartnerCompany (_update_delivery_partner_company, sale_order.py:261-269)', () => {
  test('a partner of another company than the warehouse is cleared', () => {
    expect(
      shouldClearDeliveryPartnerCompany({ partnerCompanyId: 2n, warehouseCompanyId: 1n }),
    ).toBe(true);
    expect(
      shouldClearDeliveryPartnerCompany({ partnerCompanyId: 1n, warehouseCompanyId: 1n }),
    ).toBe(false);
    expect(
      shouldClearDeliveryPartnerCompany({ partnerCompanyId: null, warehouseCompanyId: 1n }),
    ).toBe(false);
  });
});

describe('isPortalReturnAllowed (_is_portal_return_allowed, sale_order.py:271-281)', () => {
  const input = {
    allowSpontaneousReturns: true,
    state: 'sale',
    effectiveDate: date('2026-03-01T00:00:00Z'),
    now: date('2026-03-10T00:00:00Z'),
    returnValidityDays: 14,
  };

  test('a recent confirmed delivery is returnable', () => {
    expect(isPortalReturnAllowed(input)).toBe(true);
  });

  test('the company, the state, the effective date and the window all gate it', () => {
    expect(isPortalReturnAllowed({ ...input, allowSpontaneousReturns: false })).toBe(false);
    expect(isPortalReturnAllowed({ ...input, state: 'draft' })).toBe(false);
    expect(isPortalReturnAllowed({ ...input, effectiveDate: null })).toBe(false);
    expect(isPortalReturnAllowed({ ...input, returnValidityDays: 5 })).toBe(false);
  });
});

describe('computeInvoiceDeliveryDate (_prepare_invoice, sale_order.py:312-315)', () => {
  test('the invoice takes the effective date', () => {
    const effective = date('2026-01-02T00:00:00Z');
    expect(computeInvoiceDeliveryDate(effective)).toEqual(effective);
    expect(computeInvoiceDeliveryDate(null)).toBeNull();
  });
});
