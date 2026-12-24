// Blog dynamic snippet options and builder page flags.
// Sources (pinned odoo-old 20.0 checkout, commit 67611077d3ee):
//   static/src/website_builder/dynamic_snippet_blog_posts_option.js
//   static/src/website_builder/dynamic_snippet_blog_posts_option_plugin.js
//   static/src/website_builder/blog_page_option_plugin.js
//   static/src/website_builder/blog_post_page_option_plugin.js
//   static/src/website_builder/blog_post_tags_option.js

export const BLOG_POST_MODEL = 'blog.post';

/**
 * BlogSearchbarOptionPlugin resources: the two date orderings, only shown
 * when the blogs search option is enabled. Labels are the English source.
 */
export const BLOG_SEARCHBAR_ORDER_BY_ITEMS = [
  { label: 'Date (old to new)', orderBy: 'published_date asc', dependency: 'search_blogs_opt' },
  { label: 'Date (new to old)', orderBy: 'published_date desc', dependency: 'search_blogs_opt' },
] as const;

const PICTURE_SIZE_TEMPLATES = [
  'website_blog.dynamic_filter_template_blog_post_big_picture',
  'website_blog.dynamic_filter_template_blog_post_horizontal',
  'website_blog.dynamic_filter_template_blog_post_card',
];

const TEASER_TEMPLATES = [
  'website_blog.dynamic_filter_template_blog_post_list',
  'website_blog.dynamic_filter_template_blog_post_card',
];

const DATE_TEMPLATES = [
  'website_blog.dynamic_filter_template_blog_post_list',
  'website_blog.dynamic_filter_template_blog_post_horizontal',
  'website_blog.dynamic_filter_template_blog_post_card',
  'website_blog.dynamic_filter_template_blog_post_single_full',
  'website_blog.dynamic_filter_template_blog_post_single_aside',
  'website_blog.dynamic_filter_template_blog_post_single_circle',
];

const CATEGORY_TEMPLATES = [
  ...DATE_TEMPLATES,
  'website_blog.dynamic_filter_template_blog_post_single_badge',
];

/** DynamicSnippetBlogPostsOption.showPictureSizeOption. */
export function showPictureSizeOption(templateKey: string): boolean {
  return PICTURE_SIZE_TEMPLATES.includes(templateKey);
}

/** DynamicSnippetBlogPostsOption.showTeaserOption. */
export function showTeaserOption(templateKey: string): boolean {
  return TEASER_TEMPLATES.includes(templateKey);
}

/** DynamicSnippetBlogPostsOption.showDateOption. */
export function showDateOption(templateKey: string): boolean {
  return DATE_TEMPLATES.includes(templateKey);
}

/** DynamicSnippetBlogPostsOption.showCategoryOption. */
export function showCategoryOption(templateKey: string): boolean {
  return CATEGORY_TEMPLATES.includes(templateKey);
}

/** DynamicSnippetBlogPostsOption.showNewTagOption. */
export function showNewTagOption(templateKey: string): boolean {
  return templateKey === 'website_blog.dynamic_filter_template_blog_post_single_badge';
}

/** DynamicSnippetBlogPostsOption.showHoverEffectOption. */
export function showHoverEffectOption(templateKey: string): boolean {
  return templateKey === 'website_blog.dynamic_filter_template_blog_post_big_picture';
}

/** DynamicSnippetBlogPostsOption.showCoverImageOption. */
export function showCoverImageOption(templateKey: string): boolean {
  return [
    'website_blog.dynamic_filter_template_blog_post_single_aside',
    'website_blog.dynamic_filter_template_blog_post_single_circle',
  ].includes(templateKey);
}

/** DynamicSnippetBlogPostsOptionPlugin.getModelNameFilter. */
export function getModelNameFilter(): string {
  return BLOG_POST_MODEL;
}

/**
 * onSnippetDropped: the option key defaults are set on, depending on which
 * snippet was dropped. Null when the snippet is not a blog posts snippet.
 */
export function snippetOptionKey(input: {
  readonly isDynamicBlogPosts: boolean;
  readonly isCarousel: boolean;
}): 'dynamicSnippetOption' | 'dynamicSnippetCarouselOption' | null {
  if (input.isDynamicBlogPosts) {
    return 'dynamicSnippetOption';
  }
  if (input.isCarousel) {
    return 'dynamicSnippetCarouselOption';
  }
  return null;
}

/** SetRecommendedNextPostAction.getValue: parseInt(dataset) || 0. */
export function parseRecommendedNextPostId(datasetNextPostId: string | null | undefined): number {
  return Number.parseInt(datasetNextPostId ?? '', 10) || 0;
}

/** BlogPageOption useDomState: the next post recommendation flag. */
export function blogPageHasRecommendedNextPost(hasRecommendedNextPostElement: boolean): boolean {
  return hasRecommendedNextPostElement;
}

/** BlogPostPageOption useDomState: a specific blog page, not "All blogs". */
export function isOnBlogPage(hasSingleBlogTopElement: boolean): boolean {
  return hasSingleBlogTopElement;
}
