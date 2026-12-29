import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computeExtraReplenishments,
  computeReplenishmentReceipt,
  formatExtraReplenishment,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_mrp/report/mrp_report_mo_overview.py.
// Odoo cases: test_purchase_mrp_flow.py test_mo_overview (:732-776),
// test_mo_overview_mto_purchase_with_backorders (:1082-1131).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

describe('computeExtraReplenishments (mrp_report_mo_overview.py:10-33)', () => {
  const price = (_line: unknown, quantity: number): number => quantity * 10;

  test('destination moves consume the line quantity and the rest is unlinked', () => {
    expect(
      computeExtraReplenishments({
        poLines: [
          {
            id: 1n,
            orderId: 100n,
            productQty: 3,
            uom: unit,
            destMoves: [
              { rawMaterialProductionId: 5n, productUomQty: 2, uom: unit },
              { rawMaterialProductionId: 5n, productUomQty: 1, uom: unit },
            ],
          },
          {
            id: 2n,
            orderId: 200n,
            productQty: 5,
            uom: unit,
            destMoves: [],
          },
        ],
        calculatePoPrice: price,
        productUnitDigits: 2,
      }),
    ).toEqual([
      { name: 'purchase.order', id: 100n, cost: 20, quantity: 2, uom: unit, productionId: 5n },
      { name: 'purchase.order', id: 100n, cost: 10, quantity: 1, uom: unit, productionId: 5n },
      { name: 'purchase.order', id: 200n, cost: 50, quantity: 5, uom: unit, productionId: null },
    ]);
  });

  test('a destination move never takes more than the line quantity', () => {
    expect(
      computeExtraReplenishments({
        poLines: [
          {
            id: 1n,
            orderId: 100n,
            productQty: 3,
            uom: unit,
            destMoves: [{ rawMaterialProductionId: 5n, productUomQty: 5, uom: unit }],
          },
        ],
        calculatePoPrice: price,
        productUnitDigits: 2,
      }),
    ).toEqual([
      { name: 'purchase.order', id: 100n, cost: 30, quantity: 3, uom: unit, productionId: 5n },
    ]);
  });

  test('the move quantity is converted to the line UoM', () => {
    expect(
      computeExtraReplenishments({
        poLines: [
          {
            id: 1n,
            orderId: 100n,
            productQty: 20,
            uom: unit,
            destMoves: [{ rawMaterialProductionId: 5n, productUomQty: 1, uom: dozen }],
          },
        ],
        calculatePoPrice: price,
        productUnitDigits: 2,
      }),
    ).toEqual([
      { name: 'purchase.order', id: 100n, cost: 120, quantity: 12, uom: unit, productionId: 5n },
      { name: 'purchase.order', id: 100n, cost: 80, quantity: 8, uom: unit, productionId: null },
    ]);
  });

  test('moves without a production are ignored', () => {
    expect(
      computeExtraReplenishments({
        poLines: [
          {
            id: 1n,
            orderId: 100n,
            productQty: 3,
            uom: unit,
            destMoves: [{ rawMaterialProductionId: null, productUomQty: 1, uom: unit }],
          },
        ],
        calculatePoPrice: price,
        productUnitDigits: 2,
      }),
    ).toEqual([
      { name: 'purchase.order', id: 100n, cost: 30, quantity: 3, uom: unit, productionId: null },
    ]);
  });

  test('formatExtraReplenishment defaults the production', () => {
    expect(formatExtraReplenishment({ orderId: 1n, quantity: 2, cost: 4, uom: unit })).toEqual({
      name: 'purchase.order',
      id: 1n,
      cost: 4,
      quantity: 2,
      uom: unit,
      productionId: null,
    });
  });
});

describe('computeReplenishmentReceipt (mrp_report_mo_overview.py:46-54)', () => {
  const planned = new Date('2026-01-10T00:00:00Z');

  test('an unconfirmed purchase order is estimated at its planned date', () => {
    expect(
      computeReplenishmentReceipt({
        docName: 'purchase.order',
        state: 'draft',
        datePlanned: planned,
        openPickingScheduledDates: [new Date('2026-02-01T00:00:00Z')],
        baseReceipt: { type: 'unavailable', date: planned },
      }),
    ).toEqual({ type: 'estimated', date: planned });
  });

  test('a confirmed purchase order is expected at the latest open picking', () => {
    expect(
      computeReplenishmentReceipt({
        docName: 'purchase.order',
        state: 'purchase',
        datePlanned: planned,
        openPickingScheduledDates: [
          new Date('2026-01-20T00:00:00Z'),
          new Date('2026-01-25T00:00:00Z'),
        ],
        baseReceipt: { type: 'unavailable', date: planned },
      }),
    ).toEqual({ type: 'expected', date: new Date('2026-01-25T00:00:00Z') });
  });

  test('without open pickings the planned date is expected', () => {
    expect(
      computeReplenishmentReceipt({
        docName: 'purchase.order',
        state: 'purchase',
        datePlanned: planned,
        openPickingScheduledDates: [],
        baseReceipt: { type: 'unavailable', date: planned },
      }),
    ).toEqual({ type: 'expected', date: planned });
  });

  test('other documents keep the base receipt', () => {
    const base = { type: 'available', date: planned };
    expect(
      computeReplenishmentReceipt({
        docName: 'stock.picking',
        state: 'done',
        datePlanned: planned,
        openPickingScheduledDates: [],
        baseReceipt: base,
      }),
    ).toBe(base);
  });
});
