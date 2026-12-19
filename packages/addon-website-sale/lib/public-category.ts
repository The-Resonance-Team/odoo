// `product.public.category` pure computes and helpers.
// Odoo 20 source:
// odoo-old/addons/website_sale/models/product_public_category.py:44-245.

import { SHOP_PATH } from './shop-path';

/**
 * `_compute_parents_and_self` (:100-109): the ids of `parent_path` without the
 * trailing slash, or the category itself when it has no stored path.
 */
export function computeParentsAndSelf(
  parentPath: string | false | null | undefined,
  selfId: number,
): number[] {
  if (!parentPath) return [selfId];
  return parentPath
    .split('/')
    .slice(0, -1)
    .filter((part) => part !== '')
    .map(Number);
}

/**
 * `_compute_display_name` (:113-126): with parent categories (the default) the
 * names are joined by " / " and a missing name reads "New"; without them the
 * base display name is the record's own name.
 */
export function computeCategoryDisplayName(
  parentsAndSelfNames: readonly (string | false | null)[],
  showParentCategories = true,
): string {
  if (!showParentCategories) return parentsAndSelfNames.at(-1) || '';
  return parentsAndSelfNames.map((name) => name || 'New').join(' / ');
}

/**
 * `_compute_not_in_shop` (:92-98): a category inherits its parent's flag; a
 * root category keeps the field's default `false`.
 */
export function computeNotInShop(parentNotInShop: boolean | null | undefined): boolean {
  return parentNotInShop ?? false;
}

/** `_compute_website_url` (:128-141): the shop category URL of the last 5 slugs. */
export function buildCategoryWebsiteUrl(slugs: readonly string[]): string {
  return `${SHOP_PATH}/category/${slugs.join('/')}`;
}

/**
 * `_compute_website_url` (:128-141): assign a URL to categories with an id,
 * and to non-internal users only when they have published products. Returns
 * `undefined` when the category is left to the base compute.
 */
export function computeCategoryWebsiteUrl(input: {
  readonly id: number;
  readonly parentsAndSelfNames: readonly string[];
  readonly hasPublishedProducts: boolean;
  readonly isInternalUser: boolean;
  readonly slug: (name: string) => string;
}): string | undefined {
  if (!input.id) return undefined;
  if (!input.isInternalUser && !input.hasPublishedProducts) return undefined;
  return buildCategoryWebsiteUrl(input.parentsAndSelfNames.slice(-5).map(input.slug));
}

/**
 * `_search_has_published_products` (:151-170): the search only answers
 * `("in", [True])`; the SQL subquery expands each matching category's
 * `parent_path` into all its parents and itself.
 */
export function expandParentPaths(parentPaths: readonly string[]): number[] {
  const ids = new Set<number>();
  for (const parentPath of parentPaths) {
    for (const part of parentPath.split('/')) {
      if (part) ids.add(Number(part));
    }
  }
  return [...ids];
}

/** `get_available_snippet_categories` (:190-214): format one read_group row. */
export function formatSnippetCategory(parentName: string, childCount: number): string {
  return `${parentName} (${childCount})`;
}

/**
 * `_get_available_category_domain` (:216-232): website categories (or generic
 * ones); non-designers only see categories with published products.
 */
export function isAvailableSnippetCategory(input: {
  readonly websiteId: number;
  readonly categoryWebsiteId: number | false | null;
  readonly hasPublishedProducts: boolean;
  readonly isWebsiteDesigner: boolean;
}): boolean {
  const onWebsite =
    input.categoryWebsiteId === false ||
    input.categoryWebsiteId === null ||
    input.categoryWebsiteId === input.websiteId;
  return onWebsite && (input.isWebsiteDesigner || input.hasPublishedProducts);
}

/** Mapping entry of `_search_get_detail` (:174-209). */
export interface SearchDetailField {
  readonly name: string;
  readonly type: string;
  readonly match?: boolean;
  readonly truncate?: boolean;
  readonly html?: boolean;
}

/** `_search_get_detail` (:174-209): the static mapping and order decision. */
export function getPublicCategorySearchDetail(input: {
  readonly order: string;
  readonly baseDomain: readonly unknown[];
  readonly groupName: string;
}): Record<string, unknown> {
  return {
    model: 'product.public.category',
    base_domain: input.baseDomain,
    search_fields: ['name', 'website_description'],
    fetch_fields: ['id', 'name', 'parents_and_self', 'website_description'],
    mapping: {
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'url', type: 'text', truncate: false },
      search_item_metadata: { name: 'breadcrumb', type: 'text', truncate: false, match: true },
      image_url: { name: 'image_url', type: 'html' },
      description: { name: 'website_description', type: 'text', html: true, match: true },
    } satisfies Record<string, SearchDetailField>,
    icon: 'folder',
    order: input.order.includes('name desc') ? 'name desc, id desc' : 'name asc, id desc',
    group_name: input.groupName,
    sequence: 30,
  };
}

/**
 * `_search_render_results` (:211-223): the URL, image URL and breadcrumb of
 * one category search result (the breadcrumb drops the category itself).
 */
export function renderPublicCategorySearchResult(input: {
  readonly id: number;
  readonly parentsAndSelfNames: readonly string[];
}): { readonly url: string; readonly imageUrl: string; readonly breadcrumb: string } {
  return {
    url: `/shop/category/${input.id}`,
    imageUrl: `/web/image/product.public.category/${input.id}/image_128`,
    breadcrumb: input.parentsAndSelfNames.slice(0, -1).join(' / '),
  };
}
