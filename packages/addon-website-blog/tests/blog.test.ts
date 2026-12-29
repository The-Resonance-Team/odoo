import { describe, expect, test } from 'bun:test';

import {
  buildBlogBreadcrumbs,
  buildBlogPostBreadcrumbs,
  computeBlogPostCount,
  computeBlogWebsiteUrl,
  computeDefaultSequence,
  groupBlogTags,
  planBlogActiveWrite,
  replySubtype,
} from '../index';

describe('blog.blog', () => {
  test('computeDefaultSequence is the search max plus one', () => {
    // _default_sequence (website_blog.py:31-32): order sequence desc limit 1.
    expect(computeDefaultSequence([])).toBe(1);
    expect(computeDefaultSequence([3, 7, 5])).toBe(8);
    expect(computeDefaultSequence([0])).toBe(1);
  });

  test('computeBlogWebsiteUrl is the /blog/<slug> path', () => {
    expect(computeBlogWebsiteUrl('my-blog')).toBe('/blog/my-blog');
  });

  test('computeBlogPostCount is the length of the o2m', () => {
    expect(computeBlogPostCount([])).toBe(0);
    expect(computeBlogPostCount([1, 2, 3])).toBe(3);
  });

  test('planBlogActiveWrite archives the posts with the blog', () => {
    // write (website_blog.py:56-65): active in vals propagates to every post.
    expect(planBlogActiveWrite({ active: false }, [4, 5])).toEqual({
      active: false,
      postIds: [4, 5],
    });
    expect(planBlogActiveWrite({ active: true }, [4])).toEqual({ active: true, postIds: [4] });
    expect(planBlogActiveWrite({ name: 'x' }, [4])).toBeNull();
  });

  test('replySubtype turns a reply to the published message into a note', () => {
    // message_post (website_blog.py:67-76).
    const input = {
      parentSubtype: 7,
      publishedSubtype: 7,
      noteSubtype: 3,
      subtype: 7,
    };
    expect(replySubtype({ ...input, hasParent: true })).toBe(3);
    expect(replySubtype({ ...input, hasParent: false })).toBe(7);
    expect(replySubtype({ ...input, hasParent: true, parentSubtype: 5 })).toBe(7);
    expect(replySubtype({ ...input, hasParent: true, subtype: null })).toBe(3);
  });

  test('groupBlogTags filters by frequency and splits per blog', () => {
    // all_tags (website_blog.py:78-110), rows ordered by count desc.
    const rows = [
      { blogId: 1, tagId: 3, frequency: 5 },
      { blogId: 1, tagId: 1, frequency: 2 },
      { blogId: 2, tagId: 2, frequency: 1 },
      { blogId: 1, tagId: 4, frequency: 0 },
    ];
    const perBlog = groupBlogTags(rows, { blogIds: [1, 2, 3] });
    expect(perBlog).toBeInstanceOf(Map);
    expect([...(perBlog as Map<number, number[]>)]).toEqual([
      [1, [3, 1]],
      [2, [2]],
      [3, []],
    ]);
    expect(groupBlogTags(rows, { blogIds: [1, 2], join: true })).toEqual([1, 2, 3]);
    expect(groupBlogTags(rows, { blogIds: [1], minLimit: 3 })).toEqual(new Map([[1, [3]]]));
  });

  test('buildBlogBreadcrumbs appends the blog index and the blog', () => {
    const parent = [{ name: 'Home', url: '/' }];
    expect(buildBlogBreadcrumbs(parent, { name: 'News', websiteUrl: '/blog/news' })).toEqual([
      { name: 'Home', url: '/' },
      { name: 'Blog Posts', url: '/blog' },
    ]);
    expect(
      buildBlogBreadcrumbs(parent, { name: 'News', websiteUrl: '/blog/news', isDetailPage: true }),
    ).toEqual([
      { name: 'Home', url: '/' },
      { name: 'Blog Posts', url: '/blog' },
      { name: 'News', url: '/blog/news' },
    ]);
  });

  test('buildBlogPostBreadcrumbs appends the post on a detail page', () => {
    // blog.post._get_breadcrumb_items (website_blog.py:441-449).
    const blog = { name: 'News', websiteUrl: '/blog/news' };
    expect(
      buildBlogPostBreadcrumbs({
        blog,
        isDetailPage: false,
        postName: 'Hello',
        postUrl: '/blog/news/hello',
      }),
    ).toEqual([{ name: 'Blog Posts', url: '/blog' }]);
    expect(
      buildBlogPostBreadcrumbs({
        blog,
        isDetailPage: true,
        postName: 'Hello',
        postUrl: '/blog/news/hello',
      }),
    ).toEqual([
      { name: 'Blog Posts', url: '/blog' },
      { name: 'Hello', url: '/blog/news/hello' },
    ]);
    expect(
      buildBlogPostBreadcrumbs({
        parentItems: [{ name: 'Home', url: '/' }],
        blog: null,
        isDetailPage: false,
      }),
    ).toEqual([{ name: 'Home', url: '/' }]);
  });
});
