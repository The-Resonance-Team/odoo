// Public entry point: the website builder and interaction helpers of
// website_blog (table of contents, dynamic snippet options, share links).
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website_blog.md maps every method.

export {
  assignHeadingIds,
  computeActiveTocTarget,
  computeAdaptedStickyPosition,
  computeStickyDefaultPosition,
  computeStickyTop,
  computeTocLevels,
  parseHeadingId,
  TOC_ID_PREFIX,
} from './lib/toc';
export type { TocElementIds, TocElementState } from './lib/toc';

export { buildShareUrl } from './lib/share';
export type { ShareNetwork } from './lib/share';

export {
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
} from './lib/dynamic-snippet';
