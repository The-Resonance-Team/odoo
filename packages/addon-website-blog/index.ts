// Public entry point: pure ports of the Odoo 20 website_blog models.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website_blog.md maps every method. The controller and JS helpers
// are ./listing and ./builder.

export { computeBlogPostCount, computeBlogWebsiteUrl, computeDefaultSequence } from './lib/blog';
export type {
  BlogActiveWritePlan,
  BlogTagRow,
  BreadcrumbItem,
  GroupBlogTagsOptions,
} from './lib/blog';
export {
  buildBlogBreadcrumbs,
  buildBlogPostBreadcrumbs,
  groupBlogTags,
  planBlogActiveWrite,
  replySubtype,
} from './lib/blog';

export {
  applyPublishedRecipientGroups,
  computeAuthorAvatarUrl,
  computeBlogPostUrl,
  computeCommentCounts,
  computeTeaser,
  CUSTOMER_PORTAL_MESSAGE_TYPES,
  defaultBlogPostContent,
  enrichBlogSearchResults,
  overrideMailOperation,
  planAccessAction,
  planTeaserWrite,
  shouldNotifyPublishedPost,
  shouldNotifyThreadByInbox,
} from './lib/blog-post';
export type {
  AccessActionInput,
  BlogSearchResultExtra,
  RecipientGroup,
  TeaserInput,
  TeaserWritePlan,
} from './lib/blog-post';
export { computeBlogPostWriteValues } from './lib/blog-post';

export {
  buildBlogJsonLd,
  buildBlogPostJsonLd,
  buildBlogPostWebsiteMeta,
  extractCoverImage,
  jsonLdSchemaKinds,
} from './lib/structured-data';
export type { JsonLdSchemaKind } from './lib/structured-data';
export type { BlogPostAuthorInput, BlogPostJsonLdInput } from './lib/structured-data';

export { blogPostSamples, computeFieldNames, mergeSamples } from './lib/snippet-filter';
export type { BlogPostSample } from './lib/snippet-filter';

export {
  appendBlogSearchDetail,
  buildBlogCreateValues,
  buildBlogMenuValues,
  getSearchScopes,
  getSuggestedControllers,
  planConfiguratorMenuLinks,
} from './lib/website';
export type {
  BlogMenuSource,
  ConfiguratorMenuStep,
  SearchScope,
  SuggestedController,
} from './lib/website';

export { computeBlogPostStatistics } from './lib/visitor';
export type { VisitorBlogStatistics, VisitorStatisticsData } from './lib/visitor';

export { htmlEscape, imagesFromHtml, textFromHtml } from './lib/html';

export {
  addMonthsClamped,
  formatDate,
  formatIsoDatetime,
  formatServerDatetime,
  parseServerDatetime,
} from './lib/dates';
