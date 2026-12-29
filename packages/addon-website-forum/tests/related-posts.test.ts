import { describe, expect, test } from 'bun:test';

import { getRelatedPostIds, jaccardSimilarity } from '../index';

// Odoo 20 source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee):1017-1059
// Odoo test: odoo-old/addons/website_forum/tests/test_forum_post.py:9-35
// (test_get_related_posts).

describe('jaccardSimilarity', () => {
  test('is intersection over union', () => {
    expect(jaccardSimilarity([1, 2], [2, 3])).toBeCloseTo(1 / 3, 10);
    expect(jaccardSimilarity([1, 2], [1, 2])).toBe(1);
    expect(jaccardSimilarity([1], [2])).toBe(0);
    expect(jaccardSimilarity([], [2])).toBe(0);
  });
});

describe('getRelatedPostIds (_get_related_posts)', () => {
  const now = new Date('2024-01-01T00:00:00Z');
  const posts = Array.from({ length: 11 }, (_, index) => ({
    id: 100 + index,
    tagIds: Array.from({ length: index }, (_unused, tag) => tag + 1),
    lastActivityDate: new Date(now.getTime() - index * 86_400_000),
  }));

  test('a post without tags has no related posts', () => {
    expect(getRelatedPostIds(posts[0]!.id, posts[0]!.tagIds, posts)).toEqual([]);
  });

  test('the five most similar posts win', () => {
    expect(getRelatedPostIds(posts[1]!.id, posts[1]!.tagIds, posts)).toEqual(
      posts.slice(2, 7).map((post) => post.id),
    );
  });

  test('the last post finds the five preceding by decreasing similarity', () => {
    expect(getRelatedPostIds(posts[10]!.id, posts[10]!.tagIds, posts)).toEqual(
      posts
        .slice(5, 10)
        .map((post) => post.id)
        .reverse(),
    );
  });

  test('equal tag sets are ordered by last activity', () => {
    const allTags = posts[10]!.tagIds;
    const tagged = posts.map((post) => ({ ...post, tagIds: allTags }));
    expect(getRelatedPostIds(tagged[0]!.id, allTags, tagged)).toEqual([101, 102, 103, 104, 105]);
    expect(getRelatedPostIds(tagged[10]!.id, allTags, tagged)).toEqual([100, 101, 102, 103, 104]);
  });
});
