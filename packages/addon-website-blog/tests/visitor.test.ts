import { describe, expect, test } from 'bun:test';

import { computeBlogPostStatistics } from '../index';

describe('website.visitor statistics', () => {
  test('computeBlogPostStatistics maps ids and counts', () => {
    // _compute_blog_post_statistics (website_visitor.py:21-27).
    const result = computeBlogPostStatistics(
      new Map([
        [1, { ids: [10, 11], count: 2 }],
        [2, { ids: [], count: 0 }],
      ]),
      [1, 2, 3],
    );
    expect([...result]).toEqual([
      [1, { blogPostIds: [10, 11], count: 2 }],
      [2, { blogPostIds: [], count: 0 }],
      [3, { blogPostIds: [], count: 0 }],
    ]);
  });

  test('computeBlogPostStatistics accepts a plain object', () => {
    expect([...computeBlogPostStatistics({ 4: { ids: [1], count: 1 } }, [4])]).toEqual([
      [4, { blogPostIds: [1], count: 1 }],
    ]);
  });
});
