// Pure ports of Odoo 20 website_slides_forum slide.channel behavior
// (odoo-old/addons/website_slides_forum/models/slide_channel.py).
// ORM writes, actions, env refs and security groups stay with the caller.

/** The SQL unique constraint declared on slide.channel (:13-16). */
export const SLIDE_CHANNEL_FORUM_UNIQ = {
  name: 'slide_channel._forum_uniq',
  message: 'Only one course per forum!',
} as const;

/** The fixed action payload returned by action_redirect_to_forum (:18-27). */
export interface ForumRedirectAction {
  readonly xmlId: 'website_forum.forum_post_action';
  readonly viewMode: 'list';
  readonly context: { readonly create: false };
  readonly domain: readonly [['forum_id', '=', bigint | number]];
}

/**
 * Build the forum posts action for a channel.
 *
 * Mirrors `action_redirect_to_forum` (slide_channel.py:18-27); the caller
 * resolves the xmlid to an action record and injects the id.
 */
export function buildForumRedirectAction(forumId: bigint | number): ForumRedirectAction {
  return {
    xmlId: 'website_forum.forum_post_action',
    viewMode: 'list',
    context: { create: false },
    domain: [['forum_id', '=', forumId]],
  };
}

/** forum_id.privacy value written when a channel is created (:29-33). */
export const FORUM_PRIVACY_ON_CHANNEL_CREATE = false;

/** forum_id.privacy value written for the previous forum on reassignment (:35-46). */
export const FORUM_PRIVACY_ON_CHANNEL_UNLINK = 'private';

/** XML id of the group that keeps access to a detached forum (:43). */
export const SLIDES_OFFICER_GROUP_XMLID = 'website_slides.group_website_slides_officer';

export interface ChannelForumWritePlanInput {
  /** Forum linked before the write (old_forum). */
  readonly oldForumId?: bigint | number | null;
  /** Forum linked after the write (self.forum_id after super().write). */
  readonly newForumId?: bigint | number | null;
  /** Resolved id of website_slides.group_website_slides_officer. */
  readonly officerGroupId: bigint | number;
}

export type ForumPrivacyWrite =
  | { readonly forumId: bigint | number; readonly privacy: false }
  | {
      readonly forumId: bigint | number;
      readonly privacy: 'private';
      readonly authorizedGroupId: bigint | number;
    };

/**
 * Plan the forum privacy writes triggered by a slide.channel write.
 *
 * Mirrors `write` (slide_channel.py:35-46): when forum_id is part of the
 * write, the new forum becomes public (privacy False). If the forum changed,
 * the old forum is made private and restricted to slides officers. A null id
 * represents an empty recordset (no-op in Odoo); such writes are omitted.
 */
export function planChannelForumWrites(
  input: ChannelForumWritePlanInput,
): ForumPrivacyWrite[] {
  const writes: ForumPrivacyWrite[] = [];
  if (input.newForumId != null) {
    writes.push({ forumId: input.newForumId, privacy: FORUM_PRIVACY_ON_CHANNEL_CREATE });
  }
  const changed =
    (input.oldForumId ?? null) !== (input.newForumId ?? null);
  if (changed && input.oldForumId != null) {
    writes.push({
      forumId: input.oldForumId,
      privacy: FORUM_PRIVACY_ON_CHANNEL_UNLINK,
      authorizedGroupId: input.officerGroupId,
    });
  }
  return writes;
}
