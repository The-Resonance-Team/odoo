import { describe, expect, test } from 'bun:test';

import {
  checkActiveCategories,
  checkActiveSuppliers,
  compareProductOrder,
  computeCashmoveDisplayName,
  computeCashmoveReportAmount,
  computeCashmoveReportOrderDescription,
  computeIsFavorite,
  computeIsNew,
  computeLastOrderDates,
  computeProductCount,
  computeProductImage,
  computeToppingDisplayName,
  computeWalletBalance,
  favoriteCommands,
  isCashmoveReportOrder,
  planSyncActiveFromRelated,
  planSyncActiveProducts,
  searchIsAvailableAt,
  type ProductActiveRow,
} from '../index';

// Odoo 20 source: addons/lunch/models/lunch_product.py,
// lunch_product_category.py, lunch_topping.py, lunch_cashmove.py and
// report/lunch_cashmove_report.py (pinned 67611077d3ee).

const product = (overrides: Partial<ProductActiveRow>): ProductActiveRow => ({
  id: 1,
  active: true,
  categoryId: 10,
  categoryActive: true,
  categoryName: 'Pizza',
  supplierId: 20,
  supplierActive: true,
  supplierName: 'Pizza Inn',
  ...overrides,
});

describe('lunch.product', () => {
  test('is_new is inclusive of new_until', () => {
    expect(computeIsNew({ newUntil: '2021-01-29', today: '2021-01-29' })).toBe(true);
    expect(computeIsNew({ newUntil: '2021-01-28', today: '2021-01-29' })).toBe(false);
    expect(computeIsNew({ newUntil: null, today: '2021-01-29' })).toBe(false);
  });

  test('is_favorite checks the current user', () => {
    expect(computeIsFavorite({ userId: 3, favoriteUserIds: [1, 3] })).toBe(true);
    expect(computeIsFavorite({ userId: 4, favoriteUserIds: [1, 3] })).toBe(false);
  });

  test('last order date is the latest order per product', () => {
    const dates = computeLastOrderDates({
      productIds: [1, 2],
      orders: [
        { productId: 1, date: '2021-01-20' },
        { productId: 1, date: '2021-01-29' },
        { productId: 1, date: '2021-01-25' },
        { productId: null, date: '2021-02-01' },
      ],
    });
    expect(dates.get(1)).toBe('2021-01-29');
    expect(dates.get(2)).toBeNull();
  });

  test('is_available_at search only implements in', () => {
    expect(searchIsAvailableAt('=', [5])).toBeNull();
    expect(searchIsAvailableAt('in', [5])).toEqual([
      '|',
      ['supplier_id.available_location_ids', 'in', [5]],
      ['supplier_id.available_location_ids', '=', false],
    ]);
  });

  test('active follows category and supplier', () => {
    expect(
      planSyncActiveFromRelated([
        product({ id: 1, active: true, categoryActive: false }),
        product({ id: 2, active: false }),
        product({ id: 3, active: true }),
        product({ id: 4, active: false, supplierActive: false }),
      ]),
    ).toEqual({ archive: [1], unarchive: [2] });

    expect(
      planSyncActiveProducts([product({ id: 5, active: true, categoryActive: false })]),
    ).toEqual({
      archive: [5],
      unarchive: [],
    });
  });

  test('active checks list the related archived records', () => {
    expect(checkActiveCategories([product({})])).toBeNull();
    expect(
      checkActiveCategories([
        product({ id: 1, categoryActive: false }),
        product({ id: 2, categoryActive: false }),
        product({ id: 3, categoryId: 11, categoryName: 'Sandwich', categoryActive: false }),
        product({ id: 4 }),
      ]),
    ).toBe(
      'The following product categories are archived. You should either unarchive the categories or change the category of the product.\nPizza\nSandwich',
    );
    expect(checkActiveSuppliers([product({ supplierActive: false })])).toBe(
      'The following suppliers are archived. You should either unarchive the suppliers or change the supplier of the product.\nPizza Inn',
    );
  });

  test('favorite commands link or unlink the products', () => {
    expect(favoriteCommands({ isFavorite: true, productIds: [4, 5] })).toEqual([
      [4, 4],
      [4, 5],
    ]);
    expect(favoriteCommands({ isFavorite: false, productIds: [4] })).toEqual([[3, 4]]);
  });

  test('product image falls back to the category and ordering is by name', () => {
    expect(computeProductImage({ image128: null, categoryImage128: 'cat' })).toBe('cat');
    expect(computeProductImage({ image128: 'prod', categoryImage128: 'cat' })).toBe('prod');
    expect(compareProductOrder({ name: 'Apple' }, { name: 'Banana' })).toBeLessThan(0);
  });
});

describe('lunch.product.category', () => {
  test('product count defaults missing categories to zero', () => {
    const counts = computeProductCount({
      rows: [{ categoryId: 1, count: 2 }],
      categoryIds: [1, 2],
    });
    expect(counts.get(1)).toBe(2);
    expect(counts.get(2)).toBe(0);
  });
});

describe('lunch.topping', () => {
  test('display name appends the formatted price', () => {
    expect(
      computeToppingDisplayName({
        name: 'Olives',
        price: 0.3,
        currency: { symbol: '€', position: 'after' },
      }),
    ).toBe('Olives 0.30\u00a0€');
    expect(
      computeToppingDisplayName({
        name: 'Olives',
        price: 0.3,
        currency: { symbol: '$', position: 'before' },
      }),
    ).toBe('Olives $\u00a00.30');
  });
});

describe('lunch.cashmove', () => {
  test('display name uses the id or an underscore', () => {
    expect(computeCashmoveDisplayName(5)).toBe('Lunch Cashmove #5');
    expect(computeCashmoveDisplayName(null)).toBe('Lunch Cashmove #_');
  });

  test('wallet balance rounds the sum and adds the threshold on request', () => {
    expect(computeWalletBalance({ amounts: [10, -4.95], minimumThreshold: 200 })).toBe(205.05);
    expect(
      computeWalletBalance({ amounts: [10, -4.95], minimumThreshold: 200, includeConfig: false }),
    ).toBe(5.05);
  });
});

describe('lunch.cashmove.report', () => {
  test('orders are debits and the view keeps active ordered/sent/confirmed rows', () => {
    expect(computeCashmoveReportAmount({ kind: 'cashmove', amount: 10 })).toBe(10);
    expect(computeCashmoveReportAmount({ kind: 'order', amount: 9 })).toBe(-9);
    expect(
      computeCashmoveReportOrderDescription({
        quantity: 2,
        productName: 'Pizza',
        displayToppings: 'Olives + Cheese',
      }),
    ).toBe('Order: 2 x Pizza Olives + Cheese');
    expect(isCashmoveReportOrder({ state: 'ordered', active: true })).toBe(true);
    expect(isCashmoveReportOrder({ state: 'new', active: true })).toBe(false);
    expect(isCashmoveReportOrder({ state: 'sent', active: false })).toBe(false);
  });
});
