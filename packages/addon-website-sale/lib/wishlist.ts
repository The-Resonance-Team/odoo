// `product.wishlist` pure behavior: current items, session merge plan and
// garbage-collection cutoff.
// Odoo 20 source:
// odoo-old/addons/website_sale/models/product_wishlist.py:27-96.

/** One `product.wishlist` row. */
export interface WishlistItemFacts {
  readonly id: number;
  readonly partnerId?: number | false | null;
  readonly productId: number;
  readonly websiteId: number;
  readonly createDate?: Date;
}

/** Product values the current wishlist filters on. */
export interface WishlistProductFacts {
  readonly productId: number;
  readonly isPublished: boolean;
  readonly hasSellableVariants: boolean;
}

export interface CurrentWishlistInput {
  readonly items: readonly WishlistItemFacts[];
  readonly hasRequest: boolean;
  readonly websiteId?: number | false | null;
  readonly isPublicUser: boolean;
  readonly partnerId: number;
  readonly sessionWishlistIds: readonly number[];
  readonly products: readonly WishlistProductFacts[];
}

/**
 * `current` (:27-54): the session's wishes for a public user, the partner's
 * wishes on the website otherwise, then only published products with
 * ecommerce-sellable variants. Without a request or website Odoo returns the
 * recordset unchanged.
 */
export function selectCurrentWishlist(input: CurrentWishlistInput): WishlistItemFacts[] {
  if (!input.hasRequest || !input.websiteId) return [...input.items];

  const sessionIds = new Set(input.sessionWishlistIds);
  const wishes = input.isPublicUser
    ? input.items.filter((item) => sessionIds.has(item.id))
    : input.items.filter(
        (item) => item.partnerId === input.partnerId && item.websiteId === input.websiteId,
      );

  const products = new Map(input.products.map((product) => [product.productId, product]));
  return wishes.filter((wish) => {
    const product = products.get(wish.productId);
    return Boolean(product?.isPublished && product.hasSellableVariants);
  });
}

/** What `_check_wishlist_from_session` (:56-72) does to the wishes. */
export interface WishlistMergePlan {
  readonly duplicatedSessionIds: number[];
  readonly remainingSessionIds: number[];
  readonly assignPartnerId: number;
  readonly unlinkDuplicated: boolean;
  readonly clearSessionKey: boolean;
}

/**
 * `_check_wishlist_from_session` (:56-72): session wishes already owned by the
 * partner are unlinked, the rest are assigned to the partner and the session
 * key is cleared.
 */
export function planSessionWishlistMerge(
  sessionWishes: readonly WishlistItemFacts[],
  partnerWishes: readonly WishlistItemFacts[],
  partnerId: number,
): WishlistMergePlan {
  const partnerProducts = new Set(partnerWishes.map((wish) => wish.productId));
  const duplicatedSessionIds = sessionWishes
    .filter((wish) => partnerProducts.has(wish.productId))
    .map((wish) => wish.id);
  const duplicated = new Set(duplicatedSessionIds);
  return {
    duplicatedSessionIds,
    remainingSessionIds: sessionWishes
      .filter((wish) => !duplicated.has(wish.id))
      .map((wish) => wish.id),
    assignPartnerId: partnerId,
    unlinkDuplicated: true,
    clearSessionKey: true,
  };
}

/** `_gc_sessions` (:74-88): wishes older than `weeks` without a partner are removed. */
export function getWishlistGcCutoff(now: Date, weeks = 5): Date {
  return new Date(now.getTime() - weeks * 7 * 86_400_000);
}

/** Values `_add_to_wishlist` (:31-54) creates. */
export interface WishlistItemValues {
  readonly partnerId: number | false;
  readonly productId: number;
  readonly currencyId: number;
  readonly pricelistId: number | false;
  readonly price: number;
  readonly websiteId: number;
}

/** `_add_to_wishlist` (:31-54): the create values, an unset id stays false. */
export function prepareWishlistItemValues(input: {
  readonly partnerId?: number | false | null;
  readonly productId: number;
  readonly currencyId: number;
  readonly pricelistId?: number | false | null;
  readonly price: number;
  readonly websiteId: number;
}): WishlistItemValues {
  return {
    partnerId: input.partnerId || false,
    productId: input.productId,
    currencyId: input.currencyId,
    pricelistId: input.pricelistId || false,
    price: input.price,
    websiteId: input.websiteId,
  };
}

/** `product.product._is_in_wishlist` (product_product.py:345-350). */
export function isInWishlist(
  productId: number,
  currentWishlistProductIds: readonly number[],
): boolean {
  return currentWishlistProductIds.includes(productId);
}
