import { describe, expect, test } from 'bun:test';

import {
  BLOG_POST_MODEL,
  BLOG_SEARCHBAR_ORDER_BY_ITEMS,
  blogPageHasRecommendedNextPost,
  getModelNameFilter,
  isOnBlogPage,
  parseRecommendedNextPostId,
  showCategoryOption,
  showCoverImageOption,
  showDateOption,
  showHoverEffectOption,
  showNewTagOption,
  showPictureSizeOption,
  showTeaserOption,
  snippetOptionKey,
} from '../builder';

const BIG = 'website_blog.dynamic_filter_template_blog_post_big_picture';
const LIST = 'website_blog.dynamic_filter_template_blog_post_list';
const BADGE = 'website_blog.dynamic_filter_template_blog_post_single_badge';
const ASIDE = 'website_blog.dynamic_filter_template_blog_post_single_aside';

describe('dynamic snippet options', () => {
  test('template predicates match the option lists', () => {
    // dynamic_snippet_blog_posts_option.js.
    expect(showPictureSizeOption(BIG)).toBe(true);
    expect(showPictureSizeOption(LIST)).toBe(false);
    expect(showTeaserOption(LIST)).toBe(true);
    expect(showTeaserOption(BIG)).toBe(false);
    expect(showDateOption(LIST)).toBe(true);
    expect(showDateOption(BADGE)).toBe(false);
    expect(showCategoryOption(BADGE)).toBe(true);
    expect(showCategoryOption(BIG)).toBe(false);
    expect(showNewTagOption(BADGE)).toBe(true);
    expect(showNewTagOption(LIST)).toBe(false);
    expect(showHoverEffectOption(BIG)).toBe(true);
    expect(showHoverEffectOption(LIST)).toBe(false);
    expect(showCoverImageOption(ASIDE)).toBe(true);
    expect(showCoverImageOption(LIST)).toBe(false);
  });

  test('model name filter is blog.post', () => {
    expect(BLOG_POST_MODEL).toBe('blog.post');
    expect(getModelNameFilter()).toBe('blog.post');
  });

  test('snippet dropped picks the option key', () => {
    // dynamic_snippet_blog_posts_option_plugin.js onSnippetDropped.
    expect(snippetOptionKey({ isDynamicBlogPosts: true, isCarousel: false })).toBe(
      'dynamicSnippetOption',
    );
    expect(snippetOptionKey({ isDynamicBlogPosts: false, isCarousel: true })).toBe(
      'dynamicSnippetCarouselOption',
    );
    expect(snippetOptionKey({ isDynamicBlogPosts: true, isCarousel: true })).toBe(
      'dynamicSnippetOption',
    );
    expect(snippetOptionKey({ isDynamicBlogPosts: false, isCarousel: false })).toBeNull();
  });

  test('searchbar orderings are the two date directions', () => {
    // BlogSearchbarOptionPlugin resources (blog_searchbar_option_plugin.js).
    expect(BLOG_SEARCHBAR_ORDER_BY_ITEMS.map((item) => item.orderBy)).toEqual([
      'published_date asc',
      'published_date desc',
    ]);
    expect(
      BLOG_SEARCHBAR_ORDER_BY_ITEMS.every((item) => item.dependency === 'search_blogs_opt'),
    ).toBe(true);
  });

  test('recommended next post id parsing', () => {
    // SetRecommendedNextPostAction.getValue: parseInt(dataset) || 0.
    expect(parseRecommendedNextPostId('42')).toBe(42);
    expect(parseRecommendedNextPostId('0')).toBe(0);
    expect(parseRecommendedNextPostId('abc')).toBe(0);
    expect(parseRecommendedNextPostId('')).toBe(0);
    expect(parseRecommendedNextPostId(null)).toBe(0);
  });

  test('page flags pass the DOM query results through', () => {
    expect(blogPageHasRecommendedNextPost(true)).toBe(true);
    expect(blogPageHasRecommendedNextPost(false)).toBe(false);
    expect(isOnBlogPage(true)).toBe(true);
    expect(isOnBlogPage(false)).toBe(false);
  });
});
