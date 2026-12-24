import { describe, expect, test } from 'bun:test';

import { planBlogPostRedirect, selectNextPost } from '../listing';

describe('next post', () => {
  // TestWebsiteBlogUi.test_next_article: posts of blog 1 are [1,2,3,4,5]
  // (search order id desc), post 6 belongs to blog 2 (website 2).
  const allPostIds = [5, 4, 3, 2, 1];

  test('the four test_next_article cases', () => {
    expect(
      selectNextPost({
        recommendedNextPostId: null,
        recommendedIsPublished: false,
        recommendedWebsiteId: null,
        currentWebsiteId: 1,
        allPostIds,
        currentPostId: 1,
      }),
    ).toEqual({ nextPostId: 5, isRecommended: false });

    expect(
      selectNextPost({
        recommendedNextPostId: 4,
        recommendedIsPublished: true,
        recommendedWebsiteId: null,
        currentWebsiteId: 1,
        allPostIds,
        currentPostId: 2,
      }),
    ).toEqual({ nextPostId: 4, isRecommended: true });

    // Public user: post 3 is not published, so the recommendation falls back.
    expect(
      selectNextPost({
        recommendedNextPostId: 3,
        recommendedIsPublished: false,
        recommendedWebsiteId: null,
        currentWebsiteId: 1,
        allPostIds: [5, 4, 2, 1],
        currentPostId: 4,
      }),
    ).toEqual({ nextPostId: 2, isRecommended: false });

    // Post 6 belongs to another website, so the recommendation is ignored.
    expect(
      selectNextPost({
        recommendedNextPostId: 6,
        recommendedIsPublished: true,
        recommendedWebsiteId: 2,
        currentWebsiteId: 1,
        allPostIds,
        currentPostId: 5,
      }),
    ).toEqual({ nextPostId: 4, isRecommended: false });
  });

  test('a single post has no next post', () => {
    expect(
      selectNextPost({
        recommendedNextPostId: null,
        recommendedIsPublished: false,
        recommendedWebsiteId: null,
        currentWebsiteId: 1,
        allPostIds: [7],
        currentPostId: 7,
      }),
    ).toEqual({ nextPostId: null, isRecommended: false });
  });

  test('a recommended post with no website is accepted', () => {
    expect(
      selectNextPost({
        recommendedNextPostId: 4,
        recommendedIsPublished: true,
        recommendedWebsiteId: 2,
        currentWebsiteId: 2,
        allPostIds,
        currentPostId: 2,
      }),
    ).toEqual({ nextPostId: 4, isRecommended: true });
  });

  test('planBlogPostRedirect follows the controller order', () => {
    // blog_post (main.py:293-305).
    expect(
      planBlogPostRedirect({
        requestBlogId: 1,
        postBlogId: 2,
        blogSlug: 'other',
        postSlug: 'hello',
        postInAllPosts: true,
      }),
    ).toEqual({ url: '/blog/other/hello', code: 301 });
    expect(
      planBlogPostRedirect({
        requestBlogId: 1,
        postBlogId: 1,
        blogSlug: 'news',
        postSlug: 'hello',
        postInAllPosts: false,
      }),
    ).toEqual({ url: '/blog/news', code: 302 });
    expect(
      planBlogPostRedirect({
        requestBlogId: 1,
        postBlogId: 1,
        blogSlug: 'news',
        postSlug: 'hello',
        postInAllPosts: true,
      }),
    ).toBeNull();
  });
});
