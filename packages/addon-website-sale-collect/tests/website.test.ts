import { describe, expect, test } from 'bun:test';

import {
  getMaxInStoreProductAvailableQty,
  getProductAvailableQty,
  selectInStoreDeliveryMethodId,
  type InStoreDeliveryMethodRef,
} from '@odoo/addon-website-sale-collect';

const method = (overrides: Partial<InStoreDeliveryMethodRef> = {}): InStoreDeliveryMethodRef => ({
  id: 1,
  deliveryType: 'in_store',
  isPublished: true,
  websiteId: false,
  companyId: false,
  ...overrides,
});

describe('_compute_in_store_dm_id (website.py:27-40)', () => {
  test('the first matching published in-store method wins', () => {
    expect(
      selectInStoreDeliveryMethodId(
        [method({ id: 1, websiteId: 2 }), method({ id: 2 }), method({ id: 3 })],
        1,
        1,
      ),
    ).toBe(2);
  });

  test('an unpublished or non in-store method is ignored', () => {
    expect(
      selectInStoreDeliveryMethodId(
        [method({ id: 1, isPublished: false }), method({ id: 2, deliveryType: 'fixed' })],
        1,
        1,
      ),
    ).toBeNull();
  });

  test('a method of another website or company is ignored', () => {
    expect(
      selectInStoreDeliveryMethodId(
        [method({ id: 1, websiteId: 2 }), method({ id: 2, companyId: 2 })],
        1,
        1,
      ),
    ).toBeNull();
  });

  test('a method of this website and company matches', () => {
    expect(
      selectInStoreDeliveryMethodId([method({ id: 4, websiteId: 1, companyId: 1 })], 1, 1),
    ).toBe(4);
  });
});

describe('_get_product_available_qty (website.py:42-61)', () => {
  const base = {
    hasInStoreDeliveryMethod: true,
    websiteWarehouseId: null,
    inStoreWarehouseCompanyIds: [1],
    websiteCompanyId: 1,
    freeQty: 3,
    maxInStoreQty: 10,
  };

  test('the Odoo test: a website warehouse takes the max with store stock', () => {
    expect(getProductAvailableQty({ ...base, websiteWarehouseId: 2 })).toBe(10);
  });

  test('a store from another company takes the max even without a website warehouse', () => {
    expect(getProductAvailableQty({ ...base, inStoreWarehouseCompanyIds: [2] })).toBe(10);
  });

  test('without a website warehouse or a foreign store the super quantity is kept', () => {
    expect(getProductAvailableQty(base)).toBe(3);
  });

  test('the Odoo test: an unpublished in-store method keeps the super quantity', () => {
    expect(getProductAvailableQty({ ...base, hasInStoreDeliveryMethod: false, freeQty: 0 })).toBe(
      0,
    );
  });
});

describe('_get_max_in_store_product_available_qty (website.py:63-73)', () => {
  test('the Odoo test: the best store quantity', () => {
    const stock = new Map([
      [1, 10],
      [2, 15],
    ]);
    expect(getMaxInStoreProductAvailableQty([1, 2], (id) => stock.get(id) ?? 0)).toBe(15);
  });

  test('no warehouse gives zero, like max(default=0)', () => {
    expect(getMaxInStoreProductAvailableQty([], () => 10)).toBe(0);
  });

  test('with warehouses the raw maximum is kept, even when negative', () => {
    expect(getMaxInStoreProductAvailableQty([1, 2], (id) => (id === 1 ? -3 : -5))).toBe(-3);
  });
});
