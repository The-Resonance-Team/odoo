import { describe, expect, test } from 'bun:test';

import {
  blogPostSearchDetail,
  buildBlogPostDomain,
  groupTagIdsByCategory,
  groupTagsByCategory,
} from '../listing';
import type { BlogSearchTag, DomainLeaf } from '../listing';

interface PostFixture {
  readonly id: number;
  readonly blogId: number;
  readonly tagIds: readonly number[];
  readonly websitePublished: boolean;
  readonly publishOn: boolean;
  readonly publishedDate?: string;
}

/** A tiny in-memory evaluator for the domain leaves the port produces. */
function matches(post: PostFixture, domain: readonly DomainLeaf[]): boolean {
  const values: Record<string, unknown> = {
    blog_id: post.blogId,
    tag_ids: post.tagIds,
    website_published: post.websitePublished,
    publish_on: post.publishOn,
    published_date: post.publishedDate,
  };
  return domain.every(([field, operator, value]) => {
    const left = values[field];
    switch (operator) {
      case '=':
        return left === value;
      case '!=':
        return left !== value;
      case '>=':
        return String(left ?? '') >= String(value);
      case '<=':
        return String(left ?? '') <= String(value);
      case 'in':
        return (
          Array.isArray(value) &&
          (value as unknown[]).some((item) =>
            Array.isArray(left) ? (left as unknown[]).includes(item) : left === item,
          )
        );
      default:
        throw new Error(`unsupported operator ${operator}`);
    }
  });
}

// Fixtures of TestBlogSearch (test_website_blog_flow.py) plus a tag category.
const TAGS: BlogSearchTag[] = [
  { id: 1, name: 'A1', categoryId: 10 },
  { id: 2, name: 'A2', categoryId: 10 },
  { id: 3, name: 'B1', categoryId: 20 },
  { id: 4, name: 'Free', categoryId: null },
];
const POSTS: PostFixture[] = [
  { id: 1, blogId: 1, tagIds: [1], websitePublished: true, publishOn: false },
  { id: 2, blogId: 1, tagIds: [2], websitePublished: true, publishOn: false },
  { id: 3, blogId: 1, tagIds: [1, 3], websitePublished: true, publishOn: false },
];

describe('blog search', () => {
  test('tag filters OR inside a category and AND across categories', () => {
    // TestBlogSearch.test_tag_same_category_or / cross_category_and / single.
    const search = (tagIds: number[]) =>
      POSTS.filter((post) =>
        matches(
          post,
          buildBlogPostDomain({
            tagIdsByCategory: groupTagIdsByCategory(TAGS.filter((tag) => tagIds.includes(tag.id))),
            isDesigner: false,
          }),
        ),
      ).map((post) => post.id);
    expect(search([1, 2])).toEqual([1, 2, 3]);
    expect(search([1, 3])).toEqual([3]);
    expect(search([1])).toEqual([1, 3]);
    expect(search([])).toEqual([1, 2, 3]);
  });

  test('buildBlogPostDomain applies blog, dates and publication state', () => {
    expect(
      buildBlogPostDomain({
        websiteDomain: [['website_id', '=', 2]],
        blogId: 7,
        isDesigner: false,
      }),
    ).toEqual([
      ['website_id', '=', 2],
      ['blog_id', '=', 7],
      ['website_published', '=', true],
    ]);
    expect(
      buildBlogPostDomain({
        dateBegin: '2021-01-01 00:00:00',
        dateEnd: '2021-01-31 23:59:59',
        isDesigner: true,
        state: 'published',
      }),
    ).toEqual([
      ['published_date', '>=', '2021-01-01 00:00:00'],
      ['published_date', '<=', '2021-01-31 23:59:59'],
      ['website_published', '=', true],
    ]);
    expect(buildBlogPostDomain({ isDesigner: true, state: 'unpublished' })).toEqual([
      ['website_published', '=', false],
      ['publish_on', '=', false],
    ]);
    expect(buildBlogPostDomain({ isDesigner: true, state: 'scheduled' })).toEqual([
      ['publish_on', '!=', false],
    ]);
    // A designer without a state gets no publication filter.
    expect(buildBlogPostDomain({ isDesigner: true })).toEqual([]);
    // Only one date bound does nothing, like the Python guard.
    expect(buildBlogPostDomain({ dateBegin: '2021-01-01', isDesigner: false })).toEqual([
      ['website_published', '=', true],
    ]);
  });

  test('groupTagsByCategory sorts groups, categories and other tags', () => {
    const grouped = groupTagsByCategory(TAGS, [
      { id: 20, name: 'beta' },
      { id: 10, name: 'Alpha' },
      { id: 30, name: 'unused' },
    ]);
    expect([...grouped.tagsByCategory.keys()]).toEqual([10, 20]);
    expect(grouped.tagsByCategory.get(10)?.map((tag) => tag.name)).toEqual(['A1', 'A2']);
    expect(grouped.tagCategory.map((category) => category.name)).toEqual(['Alpha', 'beta']);
    expect(grouped.otherTags.map((tag) => tag.name)).toEqual(['Free']);
  });

  test('blogPostSearchDetail carries the static search mapping', () => {
    // _search_get_detail (website_blog.py:332-382).
    const detail = blogPostSearchDetail({ blogId: 2, isDesigner: false });
    expect(detail.model).toBe('blog.post');
    expect(detail.icon).toBe('rss_feed');
    expect(detail.sequence).toBe(60);
    expect(detail.groupName).toBe('Blog Articles');
    expect(detail.baseDomain).toEqual([
      ['blog_id', '=', 2],
      ['website_published', '=', true],
    ]);
    expect(detail.searchFields).toEqual(['name', 'author_name', 'tag_ids.name', 'content']);
    expect(detail.fetchFields).toEqual(['name', 'website_url', 'author_name', 'content']);
    expect(Object.keys(detail.mapping)).toEqual([
      'name',
      'website_url',
      'search_item_metadata',
      'image_url',
      'tags',
      'description',
    ]);
    expect(detail.mapping.description).toEqual({
      name: 'content',
      type: 'text',
      html: true,
      match: true,
    });
    expect(blogPostSearchDetail({ isDesigner: false, groupName: 'Articles' }).groupName).toBe(
      'Articles',
    );
  });
});
