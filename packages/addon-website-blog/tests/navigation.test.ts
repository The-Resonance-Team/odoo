import { describe, expect, test } from 'bun:test';

import {
  clampFeedLimit,
  groupPublishedDatesByMonth,
  joinSlugs,
  matchSitemapQuery,
  oldBlogPostUrl,
  POST_COMMENT_PER_PAGE,
  sitemapBlogEntries,
  sitemapBlogPostEntries,
  toggleTagId,
} from '../listing';

function naive(year: number, month: number, day: number, hour = 0): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

describe('navigation', () => {
  test('groupPublishedDatesByMonth groups by year and keeps order', () => {
    // nav_list (main.py:35-54): published_date:month groups.
    const grouped = groupPublishedDatesByMonth([
      naive(2021, 3, 1),
      naive(2021, 1, 31, 10),
      naive(2020, 12, 1),
    ]);
    expect([...grouped.keys()]).toEqual([2021, 2020]);
    expect(grouped.get(2021)).toEqual([
      {
        dateBegin: '2021-03-01 00:00:00',
        dateEnd: '2021-04-01 00:00:00',
        month: 3,
        year: 2021,
      },
      {
        dateBegin: '2021-01-31 10:00:00',
        dateEnd: '2021-02-28 10:00:00',
        month: 1,
        year: 2021,
      },
    ]);
    expect(grouped.get(2020)?.[0]?.dateEnd).toBe('2021-01-01 00:00:00');
  });

  test('toggleTagId toggles a copy of the list', () => {
    // tags_list (main.py:26-33).
    const original = [1, 2];
    expect(toggleTagId(original, 2)).toEqual([1]);
    expect(toggleTagId(original, 3)).toEqual([1, 2, 3]);
    expect(original).toEqual([1, 2]);
    expect(toggleTagId([], 5)).toEqual([5]);
  });

  test('comment pager size is 10', () => {
    // _post_comment_per_page (main.py:24).
    expect(POST_COMMENT_PER_PAGE).toBe(10);
  });

  test('joinSlugs joins with commas', () => {
    expect(joinSlugs(['a', 'b'])).toBe('a,b');
    expect(joinSlugs([])).toBe('');
  });

  test('matchSitemapQuery is a case-insensitive containment', () => {
    expect(matchSitemapQuery('/blog/News', null)).toBe(true);
    expect(matchSitemapQuery('/blog/News', 'news')).toBe(true);
    expect(matchSitemapQuery('/blog/News', 'other')).toBe(false);
  });

  test('sitemapBlogEntries yields the index only with several blogs', () => {
    // sitemap_blog (main.py:178-190).
    expect(sitemapBlogEntries(['only'])).toEqual([{ loc: '/blog/only' }]);
    expect(sitemapBlogEntries(['a', 'b'])).toEqual([
      { loc: '/blog' },
      { loc: '/blog/a' },
      { loc: '/blog/b' },
    ]);
    expect(sitemapBlogEntries(['a', 'b'], '/blog/b')).toEqual([{ loc: '/blog/b' }]);
    // The query is a plain substring: 'b' also matches "/blog" and "/blog/a".
    expect(sitemapBlogEntries(['a', 'b'], 'b')).toHaveLength(3);
  });

  test('sitemapBlogPostEntries uses the canonical url and lastmod', () => {
    // sitemap_blog_post (main.py:262-280): write_date or create_date day.
    const entries = sitemapBlogPostEntries([
      {
        blogSlug: 'news',
        postSlug: 'hello',
        writeDate: naive(2024, 5, 6, 7),
        createDate: naive(2024, 1, 1),
      },
      {
        blogSlug: 'news',
        postSlug: 'draft',
        writeDate: null,
        createDate: naive(2024, 2, 3),
      },
    ]);
    expect(entries).toEqual([
      { loc: '/blog/news/hello', lastmod: '2024-05-06' },
      { loc: '/blog/news/draft', lastmod: '2024-02-03' },
    ]);
    expect(
      sitemapBlogPostEntries(
        [{ blogSlug: 'news', postSlug: 'hello', writeDate: null, createDate: naive(2024, 1, 1) }],
        'hello',
      ),
    ).toHaveLength(1);
  });

  test('clampFeedLimit is min(int(limit), 50)', () => {
    // blog_feed (main.py:243-256).
    expect(clampFeedLimit('15')).toBe(15);
    expect(clampFeedLimit('50')).toBe(50);
    expect(clampFeedLimit('100')).toBe(50);
    expect(clampFeedLimit(42)).toBe(42);
    expect(() => clampFeedLimit('abc')).toThrow(RangeError);
  });

  test('oldBlogPostUrl is the canonical permanent path', () => {
    // old_blog_post (main.py:258-260).
    expect(oldBlogPostUrl('news', 'hello')).toBe('/blog/news/hello');
  });
});
