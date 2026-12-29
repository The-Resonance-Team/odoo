import { describe, expect, test } from 'bun:test';

import type { TaxInput } from '@odoo/pkg-tax';
import type { UnitOfMeasure } from '@odoo/addon-uom';

import {
  computePoPrice,
  computeReplenishmentMoCost,
  computeSellerResupplyData,
  isDocInDone,
  selectPurchaseOrigin,
  shouldUseSellerResupply,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_mrp/report/mrp_report_mo_overview.py.
// Odoo cases: test_purchase_mrp_flow.py test_mo_overview (:732-776),
// test_mo_overview_mto_purchase_with_backorders (:1082-1131).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

const tax10: TaxInput = {
  id: 1,
  sequence: 1,
  amount: 10,
  amountType: 'percent',
  includeBaseAmount: false,
  repartitionLines: [
    { id: 1, factorPercent: 100, repartitionType: 'base', documentType: 'invoice' },
    {
      id: 2,
      factorPercent: 100,
      repartitionType: 'tax',
      documentType: 'invoice',
      accountId: 'tax-account',
    },
  ],
};

describe('seller resupply (mrp_report_mo_overview.py:56-69)', () => {
  test('delay adds the rules delay and cost converts the quantity', () => {
    expect(
      computeSellerResupplyData({
        sellerInfo: { uom: dozen, price: 10, delay: 5, currencyId: 3n },
        quantity: 12,
        rulesDelay: 2,
        uom: unit,
        productUnitDigits: 2,
      }),
    ).toEqual({ delay: 7, cost: 10, currencyId: 3n });
  });

  test('a buy rule, sellers and a selected seller are needed', () => {
    expect(shouldUseSellerResupply([{ action: 'buy' }], true, true)).toBe(true);
    expect(shouldUseSellerResupply([{ action: 'buy' }], false, true)).toBe(false);
    expect(shouldUseSellerResupply([{ action: 'manufacture' }], true, true)).toBe(false);
    expect(shouldUseSellerResupply([{ action: 'buy' }], true, false)).toBe(false);
  });
});

describe('isDocInDone (mrp_report_mo_overview.py:71-74)', () => {
  test('a confirmed purchase order with settled moves is done', () => {
    expect(
      isDocInDone({
        docName: 'purchase.order',
        state: 'purchase',
        moveStates: ['done', 'cancel'],
        baseIsDone: false,
      }),
    ).toBe(true);
    expect(
      isDocInDone({
        docName: 'purchase.order',
        state: 'purchase',
        moveStates: ['done', 'assigned'],
        baseIsDone: false,
      }),
    ).toBe(false);
    expect(
      isDocInDone({
        docName: 'purchase.order',
        state: 'draft',
        moveStates: ['done'],
        baseIsDone: false,
      }),
    ).toBe(false);
  });

  test('other documents keep the base decision', () => {
    expect(
      isDocInDone({ docName: 'stock.picking', state: 'done', moveStates: [], baseIsDone: true }),
    ).toBe(true);
  });
});

describe('selectPurchaseOrigin (mrp_report_mo_overview.py:76-79)', () => {
  test('a purchase line gives its order, otherwise the caller resolves', () => {
    expect(selectPurchaseOrigin(100n)).toBe(100n);
    expect(selectPurchaseOrigin(null)).toBeNull();
  });
});

describe('computePoPrice (mrp_report_mo_overview.py:89-97)', () => {
  test('the total is untaxed (total_void), not tax included', () => {
    // Odoo's total_void: 100 stays 100 with a 10% excluded tax...
    expect(
      computePoPrice({ priceUnit: 100, quantity: 1, taxes: [tax10], currencyRounding: 0.01 }),
    ).toBe(100);
    // ...and a 110 price with the tax included is extracted back to 100.
    expect(
      computePoPrice({
        priceUnit: 110,
        quantity: 1,
        taxes: [{ ...tax10, priceIncludeOverride: 'tax_included' }],
        currencyRounding: 0.01,
      }),
    ).toBe(100);
    expect(computePoPrice({ priceUnit: 100, quantity: 2, taxes: [], currencyRounding: 0.01 })).toBe(
      200,
    );
  });
});

describe('computeReplenishmentMoCost (mrp_report_mo_overview.py:81-87)', () => {
  const convert = (amount: number): number => amount * 1.5;

  test('a purchase line is priced, converted and rounded', () => {
    expect(
      computeReplenishmentMoCost({
        purchaseLine: {
          uom: unit,
          currencyId: 2n,
          priceUnit: 100,
          taxes: [],
          orderCurrencyRounding: 0.01,
        },
        companyId: 1n,
        quantity: 2,
        uom: unit,
        currencyId: 1n,
        currencyRounding: 0.01,
        convertCurrency: convert,
        baseCost: 0,
        productUnitDigits: 2,
      }),
    ).toBe(300);
  });

  test('other moves keep the base cost', () => {
    expect(
      computeReplenishmentMoCost({
        purchaseLine: null,
        companyId: 1n,
        quantity: 2,
        uom: unit,
        currencyId: 1n,
        currencyRounding: 0.01,
        convertCurrency: convert,
        baseCost: 42,
        productUnitDigits: 2,
      }),
    ).toBe(42);
  });
});
