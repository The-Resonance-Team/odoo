// Public entry point: the blog listing and navigation behavior of the
// website_blog controller plus the blog.post search detail.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website_blog.md maps every method.

export {
  blogPostSearchDetail,
  buildBlogPostDomain,
  groupTagIdsByCategory,
  groupTagsByCategory,
} from './lib/blog-search';
export {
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
} from './lib/blog-listing';
export type {
  BlogPostDomainOptions,
  BlogPostSearchDetail,
  BlogSearchTag,
  DomainLeaf,
  GroupedTags,
} from './lib/blog-search';
export type { BlogRouteRedirect, BlogStateInfo } from './lib/blog-listing';

export {
  clampFeedLimit,
  groupPublishedDatesByMonth,
  joinSlugs,
  matchSitemapQuery,
  oldBlogPostUrl,
  POST_COMMENT_PER_PAGE,
  sitemapBlogEntries,
  sitemapBlogPostEntries,
  toggleTagId,
} from './lib/navigation';
export type { BlogPostSitemapSource, NavMonth, SitemapEntry } from './lib/navigation';

export { planBlogPostRedirect, selectNextPost } from './lib/next-post';
export type { BlogPostRedirect, NextPostInput, NextPostResult } from './lib/next-post';
