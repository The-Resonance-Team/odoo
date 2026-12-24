// Pure ports of Odoo 20 website_slides_forum forum.forum behavior
// (odoo-old/addons/website_slides_forum/models/forum_forum.py).
// ORM access control, recordsets, domains and image storage stay with the
// caller; this module decides access and field values from plain data.

/** slide.channel visibility values relevant to forum access. */
export type ChannelVisibility = 'public' | 'connected' | 'members' | (string & {});

/** The slide channel fields read by _compute_can_access / _search_can_access. */
export interface SlideChannelAccessInput {
  readonly websitePublished: boolean;
  readonly visibility?: ChannelVisibility | null;
  readonly isMember: boolean;
}

/** The user facts that decide the forum access branch. */
export interface ForumAccessUserInput {
  readonly isSlidesOfficer: boolean;
  readonly isPublic: boolean;
}

/**
 * Whether a linked slide channel grants forum access for the user.
 *
 * Mirrors the per-channel predicate inside `_compute_can_access` (forum_forum.py:18-35):
 * - public users need a published public channel;
 * - logged-in users need a published channel that is public/connected or joined.
 */
export function channelGrantsForumAccess(
  channel: SlideChannelAccessInput,
  user: Pick<ForumAccessUserInput, 'isPublic'>,
): boolean {
  if (!channel.websitePublished) {
    return false;
  }
  if (user.isPublic) {
    return channel.visibility === 'public';
  }
  return (
    channel.visibility === 'public' ||
    channel.visibility === 'connected' ||
    channel.isMember
  );
}

/**
 * The slides-forum access override for one forum.
 *
 * Mirrors `_compute_can_access` (forum_forum.py:18-40): a slides officer has
 * access; otherwise access is granted when any linked channel qualifies. When
 * this returns false the Odoo method defers to `super()._compute_can_access()`
 * (forum's own rule), which is outside this addon.
 */
export function canAccessForumFromSlideChannels(
  channels: readonly SlideChannelAccessInput[],
  user: ForumAccessUserInput,
): boolean {
  if (user.isSlidesOfficer) {
    return true;
  }
  return channels.some((channel) => channelGrantsForumAccess(channel, user));
}

/**
 * Plain-data domain fragment contributed by the slides-forum access rule.
 *
 * Mirrors `_search_can_access` (forum_forum.py:42-57). An officer grants
 * unrestricted access (`kind: 'all'`). Otherwise the caller ORs this fragment
 * with the super domain: public users match published public channels; logged-in
 * users match published channels that are public/connected or where the user is
 * a member.
 */
export type ForumAccessDomainFragment =
  | { readonly kind: 'all' }
  | {
      readonly kind: 'public_channel';
      readonly websitePublished: true;
      readonly visibility: 'public';
    }
  | {
      readonly kind: 'published_channel_member_or_open';
      readonly websitePublished: true;
      readonly visibilityIn: readonly ['public', 'connected'];
      readonly orIsMember: true;
    };

export function forumAccessDomainFragment(
  user: ForumAccessUserInput,
): ForumAccessDomainFragment {
  if (user.isSlidesOfficer) {
    return { kind: 'all' };
  }
  if (user.isPublic) {
    return { kind: 'public_channel', websitePublished: true, visibility: 'public' };
  }
  return {
    kind: 'published_channel_member_or_open',
    websitePublished: true,
    visibilityIn: ['public', 'connected'],
    orIsMember: true,
  };
}

/**
 * The first linked slide channel id, or null when the forum has no course.
 *
 * Mirrors `_compute_slide_channel_id` (forum_forum.py:59-65).
 */
export function computeSlideChannelId(
  slideChannelIds: readonly (bigint | number)[],
): bigint | number | null {
  return slideChannelIds[0] ?? null;
}

/**
 * The forum image resolved from its linked channel.
 *
 * Mirrors `_compute_image_1920` (forum_forum.py:67-71): keep the forum image
 * when set; otherwise inherit the channel image when present.
 */
export function computeForumImage<T>(input: {
  readonly image: T | null | false | undefined;
  readonly channelImage: T | null | false | undefined;
}): T | null | false | undefined {
  if (!input.image && input.channelImage) {
    return input.channelImage;
  }
  return input.image;
}
