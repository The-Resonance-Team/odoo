// Odoo 20 source: odoo-old/addons/purchase_stock/models/stock_rule.py
// (:210-359). test_reordering_rule.py covers the procurement merging and PO
// preparation; the cases here are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  computePoDateRange,
  computePurchaseOrderDate,
  groupProcurementsToMerge,
  mergeProcurements,
  updatePurchaseOrderLineValues,
} from '../index';

import type { MergeableProcurement, MergeableValues } from '../index';

const uom = (id: bigint, factor: number) => ({ id, factor });
const unit = uom(1n, 1);
const dozen = uom(2n, 12);

describe('groupProcurementsToMerge (_get_procurements_to_merge, stock_rule.py:210-229)', () => {
  const procurement = (overrides: Partial<MergeableProcurement> = {}): MergeableProcurement => ({
    productId: 1n,
    uomId: 10n,
    propagateCancel: true,
    productDescriptionVariants: null,
    orderpointId: null,
    moveDestIds: [],
    ...overrides,
  });

  test('consecutive procurements with the same key group together', () => {
    const groups = groupProcurementsToMerge([procurement(), procurement(), procurement()]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toHaveLength(3);
  });

  test('a different product, UoM or cancellation flag splits the groups', () => {
    expect(
      groupProcurementsToMerge([procurement(), procurement({ productId: 2n }), procurement()]).map(
        (group) => group.length,
      ),
    ).toEqual([1, 1, 1]);
    expect(
      groupProcurementsToMerge([
        procurement(),
        procurement({ uomId: 20n }),
        procurement({ propagateCancel: false }),
      ]),
    ).toHaveLength(3);
  });

  test('an orderpoint only keys the group without destination moves', () => {
    expect(
      groupProcurementsToMerge([
        procurement({ orderpointId: 5n }),
        procurement({ orderpointId: 6n }),
      ]),
    ).toHaveLength(2);
    expect(
      groupProcurementsToMerge([
        procurement({ orderpointId: 5n, moveDestIds: [1n] }),
        procurement({ orderpointId: 6n, moveDestIds: [2n] }),
      ]),
    ).toHaveLength(1);
  });
});

describe('mergeProcurements (_merge_procurements, stock_rule.py:231-264)', () => {
  const values = (overrides: Partial<MergeableValues> = {}): MergeableValues => ({
    productId: 1n,
    productQty: 2,
    uomId: 10n,
    locationId: 20n,
    name: 'PO',
    origin: 'SO1',
    companyId: 1n,
    moveDestIds: [],
    orderpointId: null,
    ...overrides,
  });

  test('quantities are summed and destination moves unioned', () => {
    expect(
      mergeProcurements([
        [
          values({ productQty: 2, moveDestIds: [1n] }),
          values({ productQty: 3, moveDestIds: [2n, 1n] }),
        ],
      ]),
    ).toEqual([
      {
        productId: 1n,
        productQty: 5,
        uomId: 10n,
        locationId: 20n,
        name: 'PO',
        origin: 'SO1',
        companyId: 1n,
        moveDestIds: [1n, 2n],
        orderpointId: null,
      },
    ]);
  });

  test('the first orderpoint is kept and the last procurement gives the other fields', () => {
    const [merged] = mergeProcurements([
      [
        values({ orderpointId: 5n, name: 'first' }),
        values({ orderpointId: 6n, name: 'last', locationId: 30n }),
      ],
    ]);
    expect(merged.orderpointId).toBe(5n);
    expect(merged.name).toBe('last');
    expect(merged.locationId).toBe(30n);
  });
});

describe('updatePurchaseOrderLineValues (_update_purchase_order_line, stock_rule.py:266-291)', () => {
  const base = {
    productId: 1n,
    productQty: 2,
    productUom: dozen,
    lineUom: unit,
    lineProductQty: 5,
    linePriceUnit: 7,
    sellerInfo: null,
    orderCurrencyId: 1n,
    forceUom: false,
    moveDestIds: [3n],
    orderpointId: null,
    digits: 2,
  };

  test('the procurement quantity is converted and added to the line', () => {
    expect(updatePurchaseOrderLineValues(base)).toEqual({
      productQty: 29,
      priceUnit: 7,
      moveDestIds: [3n],
    });
  });

  test('the seller price is fixed and converted, and its UoM replaces the line UoM', () => {
    const sellerUom = uom(3n, 5);
    expect(
      updatePurchaseOrderLineValues({
        ...base,
        sellerInfo: { price: 10, uom: sellerUom, currencyId: 2n },
        fixTaxIncludedPrice: (price) => price * 1.1,
        convertCurrency: (price) => price * 2,
      }),
    ).toEqual({
      productQty: (29 * 1) / 5,
      priceUnit: 22,
      moveDestIds: [3n],
      uomId: 3n,
    });
  });

  test('a forced UoM keeps the line UoM and an orderpoint is copied', () => {
    const result = updatePurchaseOrderLineValues({
      ...base,
      forceUom: true,
      orderpointId: 9n,
      sellerInfo: { price: 10, uom: uom(3n, 5), currencyId: null },
    });
    expect(result.uomId).toBeUndefined();
    expect(result.orderpointId).toBe(9n);
  });
});

describe('computePurchaseOrderDate (_prepare_purchase_order, stock_rule.py:293-300)', () => {
  test('the earliest of the order dates and the planned date minus the delay wins', () => {
    expect(
      computePurchaseOrderDate([
        { dateOrder: null, datePlanned: new Date('2026-01-10T00:00:00Z'), supplierDelayDays: 2 },
        {
          dateOrder: new Date('2026-01-01T00:00:00Z'),
          datePlanned: new Date('2026-01-20T00:00:00Z'),
          supplierDelayDays: 0,
        },
        { dateOrder: null, datePlanned: new Date('2026-01-05T00:00:00Z'), supplierDelayDays: 1 },
      ]),
    ).toEqual(new Date('2026-01-01T00:00:00Z'));
  });
});

describe('computePoDateRange (_make_po_get_domain, stock_rule.py:325-359)', () => {
  const date = new Date('2026-01-07T10:30:00Z'); // a Wednesday

  test('the default grouping has no date range, a dropship still keeps the day', () => {
    expect(
      computePoDateRange({
        groupRfq: 'default',
        groupOn: 'default',
        pickingTypeCode: 'incoming',
        datePlanned: date,
      }),
    ).toBeNull();
    // The dropship condition guards only the reference ids, not the dates.
    expect(
      computePoDateRange({
        groupRfq: 'day',
        groupOn: 'default',
        pickingTypeCode: 'dropship',
        datePlanned: date,
      }),
    ).toEqual({
      start: new Date('2026-01-07T00:00:00Z'),
      end: new Date('2026-01-07T23:59:59.999Z'),
    });
  });

  test('a daily grouping keeps the planned day', () => {
    expect(
      computePoDateRange({
        groupRfq: 'day',
        groupOn: 'default',
        pickingTypeCode: 'incoming',
        datePlanned: date,
      }),
    ).toEqual({
      start: new Date('2026-01-07T00:00:00Z'),
      end: new Date('2026-01-07T23:59:59.999Z'),
    });
  });

  test('a weekly grouping on the expected date keeps the Sunday-Saturday week', () => {
    expect(
      computePoDateRange({
        groupRfq: 'week',
        groupOn: 'default',
        pickingTypeCode: 'incoming',
        datePlanned: date,
      }),
    ).toEqual({
      start: new Date('2026-01-04T00:00:00Z'),
      end: new Date('2026-01-10T23:59:59.999Z'),
    });
  });

  test('a weekly grouping on a fixed weekday shifts to that day', () => {
    // test_purchase_lead_time.py:152: group_rfq = 'week'.
    expect(
      computePoDateRange({
        groupRfq: 'week',
        groupOn: '1',
        pickingTypeCode: 'incoming',
        datePlanned: date,
      }),
    ).toEqual({
      start: new Date('2026-01-12T00:00:00Z'),
      end: new Date('2026-01-12T23:59:59.999Z'),
    });
  });
});
