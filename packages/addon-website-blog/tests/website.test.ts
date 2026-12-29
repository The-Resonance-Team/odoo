import { describe, expect, test } from 'bun:test';

import {
  appendBlogSearchDetail,
  buildBlogCreateValues,
  buildBlogMenuValues,
  getSearchScopes,
  getSuggestedControllers,
  planConfiguratorMenuLinks,
} from '../index';

describe('website extensions', () => {
  test('getSuggestedControllers appends the blog controller', () => {
    // website.py:10-13.
    expect(
      getSuggestedControllers([{ label: 'Shop', url: '/shop', module: 'website_sale' }]),
    ).toEqual([
      { label: 'Shop', url: '/shop', module: 'website_sale' },
      { label: 'Blog', url: '/blog', module: 'website_blog' },
    ]);
  });

  test('getSearchScopes adds the blogs scope', () => {
    // website.py:36-40.
    expect(getSearchScopes({ pages: { label: 'Pages', url: '/pages' } })).toEqual({
      pages: { label: 'Pages', url: '/pages' },
      blogs: { label: 'Blogs', url: '/blog' },
    });
  });

  test('appendBlogSearchDetail only for blog search types', () => {
    // website.py:42-46.
    expect(appendBlogSearchDetail('blogs', ['page'], 'post')).toEqual(['page', 'post']);
    expect(appendBlogSearchDetail('blog_post', [], 'post')).toEqual(['post']);
    expect(appendBlogSearchDetail('all', [], 'post')).toEqual(['post']);
    expect(appendBlogSearchDetail('products', ['product'], 'post')).toEqual(['product']);
  });

  test('configurator menu plan rewrites the first menu and creates the rest', () => {
    // website.py:15-34.
    const blogs = [
      { name: 'News', sequence: 1 },
      { name: 'Travel', sequence: 2 },
    ];
    expect(buildBlogCreateValues(blogs[0]!, 3)).toEqual({ name: 'News', website_id: 3 });
    expect(buildBlogMenuValues(7, blogs[0]!, { websiteId: 3, parentId: 9 })).toEqual({
      name: 'News',
      url: '/blog/7',
      sequence: 1,
      parent_id: 9,
      website_id: 3,
    });
    expect(planConfiguratorMenuLinks(blogs, { existingBlogMenuId: 42 })).toEqual([
      { action: 'write', menuId: 42, blog: blogs[0]! },
      { action: 'create', blog: blogs[1]! },
    ]);
    expect(planConfiguratorMenuLinks([], { existingBlogMenuId: 42 })).toEqual([]);
  });
});
