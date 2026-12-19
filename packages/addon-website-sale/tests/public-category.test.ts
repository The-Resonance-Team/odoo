// Odoo 20 source:
// odoo-old/addons/website_sale/models/product_public_category.py:44-245.
import { describe, expect, test } from 'bun:test';

import {
  buildCategoryWebsiteUrl,
  computeCategoryDisplayName,
  computeCategoryWebsiteUrl,
  computeNotInShop,
  computeParentsAndSelf,
  expandParentPaths,
  formatSnippetCategory,
  getPublicCategorySearchDetail,
  isAvailableSnippetCategory,
  renderPublicCategorySearchResult,
} from '../index';

describe('_compute_parents_and_self (product_public_category.py:100-109)', () => {
  test('parent_path is split and the trailing empty part dropped', () => {
    expect(computeParentsAndSelf('1/2/3/', 3)).toEqual([1, 2, 3]);
    expect(computeParentsAndSelf('4/9/', 9)).toEqual([4, 9]);
  });

  test('without a stored path the category is its own parent', () => {
    expect(computeParentsAndSelf(false, 4)).toEqual([4]);
    expect(computeParentsAndSelf(null, 7)).toEqual([7]);
  });
});

describe('_compute_display_name (product_public_category.py:113-126)', () => {
  test('parents and self are joined by a slash', () => {
    expect(computeCategoryDisplayName(['Clothes', 'Shoes', 'Boots'])).toBe(
      'Clothes / Shoes / Boots',
    );
  });

  test('a missing name reads New', () => {
    expect(computeCategoryDisplayName(['Clothes', false, 'Boots'])).toBe('Clothes / New / Boots');
  });

  test('show_parent_categories false falls back to the base display name', () => {
    expect(computeCategoryDisplayName(['Clothes', 'Boots'], false)).toBe('Boots');
    expect(computeCategoryDisplayName(['Clothes', false], false)).toBe('');
  });
});

describe('_compute_not_in_shop (product_public_category.py:92-98)', () => {
  test('a child copies its parent flag', () => {
    expect(computeNotInShop(true)).toBe(true);
    expect(computeNotInShop(false)).toBe(false);
  });

  test('a root category keeps the default false', () => {
    expect(computeNotInShop(undefined)).toBe(false);
    expect(computeNotInShop(null)).toBe(false);
  });
});

describe('_compute_website_url (product_public_category.py:128-141)', () => {
  test('only the five closest parents and the category itself are in the URL', () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    expect(buildCategoryWebsiteUrl(names.map((name) => name.toLowerCase()))).toBe(
      '/shop/category/a/b/c/d/e/f/g',
    );
    expect(
      computeCategoryWebsiteUrl({
        id: 7,
        parentsAndSelfNames: names,
        hasPublishedProducts: false,
        isInternalUser: true,
        slug: (name) => name.toLowerCase(),
      }),
    ).toBe('/shop/category/c/d/e/f/g');
  });

  test('a non-internal user only gets a URL for published categories', () => {
    const base = {
      id: 7,
      parentsAndSelfNames: ['Root', 'Child'],
      isInternalUser: false,
      slug: (name: string) => name.toLowerCase(),
    };
    expect(computeCategoryWebsiteUrl({ ...base, hasPublishedProducts: true })).toBe(
      '/shop/category/root/child',
    );
    expect(computeCategoryWebsiteUrl({ ...base, hasPublishedProducts: false })).toBeUndefined();
  });

  test('a new record has no URL', () => {
    expect(
      computeCategoryWebsiteUrl({
        id: 0,
        parentsAndSelfNames: ['Root'],
        hasPublishedProducts: true,
        isInternalUser: true,
        slug: (name) => name,
      }),
    ).toBeUndefined();
  });
});

describe('_search_has_published_products (product_public_category.py:143-170)', () => {
  test('parent paths expand to every parent and the category itself', () => {
    expect(expandParentPaths(['1/2/5/', '1/3/'])).toEqual([1, 2, 5, 3]);
  });
});

describe('snippet categories (product_public_category.py:190-232)', () => {
  test('a read_group row is formatted as name (count)', () => {
    expect(formatSnippetCategory('Shoes', 4)).toBe('Shoes (4)');
  });

  test('categories are limited to the website and published products for non-designers', () => {
    const base = {
      websiteId: 1,
      categoryWebsiteId: 1 as number | false,
      hasPublishedProducts: true,
      isWebsiteDesigner: false,
    };
    expect(isAvailableSnippetCategory(base)).toBe(true);
    expect(isAvailableSnippetCategory({ ...base, categoryWebsiteId: false })).toBe(true);
    expect(isAvailableSnippetCategory({ ...base, categoryWebsiteId: 2 })).toBe(false);
    expect(isAvailableSnippetCategory({ ...base, hasPublishedProducts: false })).toBe(false);
    expect(
      isAvailableSnippetCategory({
        ...base,
        hasPublishedProducts: false,
        isWebsiteDesigner: true,
      }),
    ).toBe(true);
  });
});

describe('_search_get_detail and _search_render_results (product_public_category.py:172-223)', () => {
  test('the order falls back to name ascending', () => {
    const detail = getPublicCategorySearchDetail({
      order: 'sequence asc',
      baseDomain: [['website_id', '=', 1]],
      groupName: 'Categories',
    });
    expect(detail.order).toBe('name asc, id desc');
    expect(detail.sequence).toBe(30);
    expect(detail.icon).toBe('folder');
    expect(
      getPublicCategorySearchDetail({ order: 'name desc, id', baseDomain: [], groupName: '' })
        .order,
    ).toBe('name desc, id desc');
  });

  test('the mapping names the fetched fields', () => {
    const detail = getPublicCategorySearchDetail({ order: '', baseDomain: [], groupName: '' });
    expect(detail.mapping).toEqual({
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'url', type: 'text', truncate: false },
      search_item_metadata: { name: 'breadcrumb', type: 'text', truncate: false, match: true },
      image_url: { name: 'image_url', type: 'html' },
      description: { name: 'website_description', type: 'text', html: true, match: true },
    });
  });

  test('the rendered result carries the category URL, image and parent breadcrumb', () => {
    expect(
      renderPublicCategorySearchResult({ id: 12, parentsAndSelfNames: ['Root', 'Child', 'Leaf'] }),
    ).toEqual({
      url: '/shop/category/12',
      imageUrl: '/web/image/product.public.category/12/image_128',
      breadcrumb: 'Root / Child',
    });
  });
});
