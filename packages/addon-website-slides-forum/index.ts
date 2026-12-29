// Public entry point: pure ports of Odoo 20 website_slides_forum behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Covers the database-free decisions from forum.forum (slides channel access
// override, first-channel id, image fallback), slide.channel (forum redirect
// action, forum-privacy write plan, uniqueness constraint data) and the
// website_slides_forum controller (profile forum patch). ORM recordsets,
// access control, domains, actions, views, security and translations stay with
// the caller; docs/diff/website_slides_forum.md maps every method.

export type {
  ChannelVisibility,
  ForumAccessDomainFragment,
  ForumAccessUserInput,
  SlideChannelAccessInput,
} from './lib/forum';
export {
  canAccessForumFromSlideChannels,
  channelGrantsForumAccess,
  computeForumImage,
  computeSlideChannelId,
  forumAccessDomainFragment,
} from './lib/forum';

export type {
  ChannelForumWritePlanInput,
  ForumPrivacyWrite,
  ForumRedirectAction,
} from './lib/channel';
export {
  buildForumRedirectAction,
  FORUM_PRIVACY_ON_CHANNEL_CREATE,
  FORUM_PRIVACY_ON_CHANNEL_UNLINK,
  planChannelForumWrites,
  SLIDE_CHANNEL_FORUM_UNIQ,
  SLIDES_OFFICER_GROUP_XMLID,
} from './lib/channel';

export type { ForumProfilePatch } from './lib/profile';
export { prepareUserProfileForumPatch } from './lib/profile';
