import { describe, expect, test } from 'bun:test';

import {
  BLOG_POST_PER_PAGE,
  buildBlogIndexPagerArgs,
  computeBlogPagerOffset,
  computeBlogSearchLimit,
  computeBlogStateCounts,
  filterTruthyIds,
  getBlogPostSearchOptions,
  planBlogRouteRedirect,
  planTagSlugRedirect,
  searchTypeIncludesBlog,
} from '../listing';

describe('blog listing', () => {
  test('state counts and paging', () => {
    expect(computeBlogStateCounts({ total: 10, published: 6, scheduled: 2 })).toEqual({
      published: 6,
      scheduled: 2,
      unpublished: 2,
    });
    expect(BLOG_POST_PER_PAGE).toBe(12);
    expect(computeBlogPagerOffset(1)).toBe(0);
    expect(computeBlogPagerOffset(3)).toBe(24);
    expect(computeBlogSearchLimit(3)).toBe(36);
    expect(computeBlogPagerOffset(2, 5)).toBe(5);
  });

  test('pager args and search options', () => {
    expect(buildBlogIndexPagerArgs({ search: 'x', dateBegin: 'a', dateEnd: 'b' })).toEqual({
      search: 'x',
      date_begin: 'a',
      date_end: 'b',
    });
    expect(buildBlogIndexPagerArgs({ dateBegin: 'a' })).toEqual({});
    expect(
      getBlogPostSearchOptions({
        blogId: 4,
        activeTagIds: [1, 2],
        dateBegin: 'a',
        dateEnd: 'b',
        state: 'published',
      }),
    ).toEqual({
      allowFuzzy: true,
      blog: '4',
      tag: '1,2',
      date_begin: 'a',
      date_end: 'b',
      state: 'published',
    });
    expect(getBlogPostSearchOptions({ noFuzzy: true })).toEqual({
      allowFuzzy: false,
      blog: null,
      tag: '',
      date_begin: null,
      date_end: null,
      state: null,
    });
  });

  test('falsy tag ids are filtered before browsing', () => {
    // test_url_with_falsy_value: a tag slug without id does not crash.
    expect(filterTruthyIds([1, 0, null, undefined, false, 3])).toEqual([1, 3]);
    expect(filterTruthyIds([0, null])).toEqual([]);
  });

  test('planTagSlugRedirect heals a stale tag path once', () => {
    // _prepare_blog_values (main.py:89-96).
    expect(
      planTagSlugRedirect({
        requestedTags: '1,2',
        activeTagSlugs: ['one', 'two'],
        fullPath: '/blog/tag/1,2?x=1',
      }),
    ).toBe('/blog/tag/one,two?x=1');
    expect(
      planTagSlugRedirect({
        requestedTags: '1,2',
        activeTagSlugs: ['one', 'two'],
        fullPath: '/blog/tag/one,two',
      }),
    ).toBeNull();
    // No existing tag: the segment is dropped.
    expect(
      planTagSlugRedirect({
        requestedTags: 'gone',
        activeTagSlugs: [],
        fullPath: '/blog/tag/gone',
      }),
    ).toBe('/blog');
    // Nothing to replace: no loop.
    expect(
      planTagSlugRedirect({ requestedTags: 'gone', activeTagSlugs: [], fullPath: '/blog' }),
    ).toBeNull();
  });

  test('planBlogRouteRedirect keeps Odoo order', () => {
    // blog route (main.py:206-221).
    expect(
      planBlogRouteRedirect({ blogRequested: false, blogCount: 1, blogSlug: 'only', isGet: true }),
    ).toEqual({ kind: 'single-blog', blogSlug: 'only' });
    expect(
      planBlogRouteRedirect({ blogRequested: true, blogCount: 1, blogSlug: 'only', isGet: true }),
    ).toBeNull();
    expect(
      planBlogRouteRedirect({
        blogRequested: true,
        blogCount: 2,
        blogSlug: 'one',
        tag: 'a,b',
        isGet: true,
      }),
    ).toEqual({ kind: 'multi-tag', tag: 'a' });
    expect(
      planBlogRouteRedirect({
        blogRequested: true,
        blogCount: 2,
        blogSlug: 'one',
        tag: 'a,b',
        isGet: false,
      }),
    ).toBeNull();
    expect(
      planBlogRouteRedirect({
        blogRequested: false,
        blogCount: 1,
        blogSlug: 'only',
        tag: 'a,b',
        isGet: true,
      }),
    ).toEqual({ kind: 'single-blog', blogSlug: 'only' });
  });

  test('searchTypeIncludesBlog lists the blog search types', () => {
    expect(['blogs', 'blog_post', 'all'].map(searchTypeIncludesBlog)).toEqual([true, true, true]);
    expect(['products', 'pages', ''].map(searchTypeIncludesBlog)).toEqual([false, false, false]);
  });
});
