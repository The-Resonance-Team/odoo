// Public entry point: pure ports of Odoo 20 website_forum core.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website_forum.md maps every method. ./karma covers rights and
// votes, ./moderation the post actions, ./content the HTML filtering,
// ./notifications the mail plans, ./jsonld structured data, ./search the
// search details, ./controllers the route decisions, ./frontend the browser
// helpers and ./profile the user profile.

export type { BreadcrumbItem, Id, SelectionEntry } from './lib/types';

// forum.forum fields, defaults and karma thresholds (forum-config.ts).
export {
  FORUM_DEFAULTS,
  FORUM_DEFAULT_ORDER_SELECTION,
  FORUM_KARMA_DEFAULTS,
  FORUM_MODE_SELECTION,
  FORUM_PRIVACY_SELECTION,
  MOST_USED_TAGS_COUNT,
  defaultWelcomeMessage,
} from './lib/forum-config';
export type { ForumMode, ForumPrivacy, WelcomeMessageStrings } from './lib/forum-config';

// forum.forum computes, access, tags and statistics (forum.ts).
export {
  canAccessSearchSupported,
  computeCanAccess,
  computeCanModerate,
  computeCountFlaggedPosts,
  computeCountPostsWaitingValidation,
  computeForumStatistics,
  computeHasPendingPost,
  computeLastPostId,
  computeTagMostUsedIds,
  computeTagUnusedIds,
  forumAnswersToToggle,
  forumBreadcrumbItems,
  forumWebsiteUrl,
  normalizeForumWriteValues,
} from './lib/forum';
export type {
  ForumAccessValues,
  ForumStatistics,
  ForumStatisticsRow,
  ForumTagValues,
  ForumWriteValues,
  LastPostValues,
  PendingPostValues,
  PostStateValues,
  ToggleAnswerValues,
} from './lib/forum';

// forum.post computes (post.ts).
export {
  POST_STATE_SELECTION,
  computeChildCount,
  computeFavoriteCount,
  computeIsFollower,
  computeHasValidatedAnswer,
  computePlainContent,
  computePostWebsiteUrl,
  computeRelevancy,
  computeSelfReply,
  computeUidHasAnswered,
  computeUserFavourite,
  computeUserVote,
  computeVoteCount,
  defaultWebsiteMeta,
  forumPostBreadcrumbItems,
  getCurrentPartner,
  hasParentCycle,
  inverseFollowerIds,
  inverseUserFavourite,
  isCanViewSearch,
  isUserFavouriteSearch,
} from './lib/post';
export type {
  CurrentPartnerValues,
  PostUrlValues,
  RelevancyValues,
  VoteCountRow,
  VoteRow,
  WebsiteMeta,
  WebsiteMetaValues,
} from './lib/post';

// Related posts by tag similarity (related-posts.ts).
export { getRelatedPostIds, jaccardSimilarity } from './lib/related-posts';
export type { RelatedPostCandidate } from './lib/related-posts';

// Website, gamification and user integrations (website.ts).
export {
  challengeCategorySelection,
  forumCountForWebsite,
  gamificationRedirectionData,
  karmaTrackingOriginSelection,
  websiteFooterLinks,
  websiteSearchDetailBuilders,
  websiteSearchScopes,
  websiteSuggestedControllers,
} from './lib/website';
export type { LinkEntry, SelectionPair } from './lib/website';

export {
  getTagsFirstChar,
  tagCreateKarmaError,
  tagWebsiteUrl,
  tagWriteCommands,
} from './lib/forum.tags';

export type { ExistingTag, TagWriteCommand, TagWriteValues } from './lib/forum.tags';
