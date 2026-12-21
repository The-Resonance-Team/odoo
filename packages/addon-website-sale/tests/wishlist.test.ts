// Odoo 20 source:
// odoo-old/addons/website_sale/models/product_wishlist.py:27-96.
import { describe, expect, test } from 'bun:test';

import {
  getWishlistGcCutoff,
  isInWishlist,
  planSessionWishlistMerge,
  prepareWishlistItemValues,
  selectCurrentWishlist,
} from '../index';

import type { WishlistItemFacts, WishlistProductFacts } from '../index';

function wish(overrides: Partial<WishlistItemFacts> = {}): WishlistItemFacts {
  return { id: 1, partnerId: false, productId: 10, websiteId: 1, ...overrides };
}

const products: WishlistProductFacts[] = [
  { productId: 10, isPublished: true, hasSellableVariants: true },
  { productId: 11, isPublished: false, hasSellableVariants: true },
  { productId: 12, isPublished: true, hasSellableVariants: false },
];

describe('current (product_wishlist.py:27-54)', () => {
  test('without a request or website the recordset is returned unchanged', () => {
    const items = [wish()];
    expect(
      selectCurrentWishlist({
        items,
        hasRequest: false,
        isPublicUser: false,
        partnerId: 3,
        sessionWishlistIds: [],
        products,
      }),
    ).toEqual(items);
  });

  test('a public user sees the wishes of the session', () => {
    const result = selectCurrentWishlist({
      items: [wish({ id: 1 }), wish({ id: 2, productId: 10 }), wish({ id: 3, productId: 11 })],
      hasRequest: true,
      websiteId: 1,
      isPublicUser: true,
      partnerId: 3,
      sessionWishlistIds: [1, 3],
      products,
    });
    expect(result.map((item) => item.id)).toEqual([1]);
  });

  test('a logged user sees their own wishes on the website', () => {
    const result = selectCurrentWishlist({
      items: [
        wish({ id: 1, partnerId: 3, websiteId: 1 }),
        wish({ id: 2, partnerId: 4, websiteId: 1 }),
        wish({ id: 3, partnerId: 3, websiteId: 2 }),
      ],
      hasRequest: true,
      websiteId: 1,
      isPublicUser: false,
      partnerId: 3,
      sessionWishlistIds: [],
      products,
    });
    expect(result.map((item) => item.id)).toEqual([1]);
  });

  test('unpublished products and products without sellable variants are filtered', () => {
    const result = selectCurrentWishlist({
      items: [
        wish({ id: 1, partnerId: 3 }),
        wish({ id: 2, partnerId: 3, productId: 11 }),
        wish({ id: 3, partnerId: 3, productId: 12 }),
      ],
      hasRequest: true,
      websiteId: 1,
      isPublicUser: false,
      partnerId: 3,
      sessionWishlistIds: [],
      products,
    });
    expect(result.map((item) => item.id)).toEqual([1]);
  });
});

describe('_check_wishlist_from_session (product_wishlist.py:56-72)', () => {
  test('session wishes already owned are unlinked and the rest assigned', () => {
    const plan = planSessionWishlistMerge(
      [
        wish({ id: 1, productId: 10 }),
        wish({ id: 2, productId: 20 }),
        wish({ id: 3, productId: 10 }),
      ],
      [wish({ id: 9, productId: 10 })],
      3,
    );
    expect(plan).toEqual({
      duplicatedSessionIds: [1, 3],
      remainingSessionIds: [2],
      assignPartnerId: 3,
      unlinkDuplicated: true,
      clearSessionKey: true,
    });
  });

  test('nothing is duplicated when the partner has no wishes', () => {
    const plan = planSessionWishlistMerge([wish({ id: 1 })], [], 3);
    expect(plan.duplicatedSessionIds).toEqual([]);
    expect(plan.remainingSessionIds).toEqual([1]);
  });
});

describe('_gc_sessions (product_wishlist.py:74-88)', () => {
  test('the cutoff is five weeks before now by default', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    expect(getWishlistGcCutoff(now).toISOString()).toBe('2026-11-15T00:00:00.000Z');
    expect(getWishlistGcCutoff(now, 1).toISOString()).toBe('2026-12-13T00:00:00.000Z');
  });
});

describe('_add_to_wishlist (product_wishlist.py:31-54)', () => {
  test('the create values keep the given ids and default unset ones to false', () => {
    expect(
      prepareWishlistItemValues({ productId: 10, currencyId: 2, price: 99.5, websiteId: 1 }),
    ).toEqual({
      partnerId: false,
      productId: 10,
      currencyId: 2,
      pricelistId: false,
      price: 99.5,
      websiteId: 1,
    });
    expect(
      prepareWishlistItemValues({
        partnerId: 3,
        productId: 10,
        currencyId: 2,
        pricelistId: 4,
        price: 1,
        websiteId: 1,
      }),
    ).toEqual({
      partnerId: 3,
      productId: 10,
      currencyId: 2,
      pricelistId: 4,
      price: 1,
      websiteId: 1,
    });
  });

  test('_is_in_wishlist checks the current product ids', () => {
    expect(isInWishlist(10, [10, 11])).toBe(true);
    expect(isInWishlist(12, [10, 11])).toBe(false);
  });
});
