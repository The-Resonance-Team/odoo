// blog.post pure behavior.
// Source: odoo-old/addons/website_blog/models/website_blog.py :176-293
// (pinned 20.0 checkout, commit 67611077d3ee).

import { htmlEscape } from './html';

/** `_compute_website_url` (:180-184): '/blog/<blog slug>/<post slug>'. */
export function computeBlogPostUrl(blogSlug: string, postSlug: string): string {
  return `/blog/${blogSlug}/${postSlug}`;
}

/** `_default_content` (:186-195): a text block with the escaped placeholder. */
export function defaultBlogPostContent(text = 'Start writing here...'): string {
  return `
        <section class="s_text_block" data-snippet="s_text_block">
            <div class="container s_allow_columns">
                <p>${htmlEscape(text)}</p>
            </div>
        </section>
        `;
}

export interface TeaserInput {
  readonly teaserManual: string | null;
  /** text_from_html(content, True) of the post content. */
  readonly contentText: string;
}

/**
 * `_compute_teaser` (:231-237): the manual teaser when set, otherwise the
 * first 200 characters of the plain content plus '...' (always appended).
 */
export function computeTeaser({ teaserManual, contentText }: TeaserInput): string {
  if (teaserManual) {
    return teaserManual;
  }
  return `${contentText.slice(0, 200)}...`;
}

export interface TeaserWritePlan {
  /** The source-language teaser_manual is empty: update it with ''. */
  readonly emptySourceTranslation: boolean;
  readonly teaserManual: string;
}

/**
 * `_set_teaser` (:239-249): writing the teaser fills the english manual
 * teaser first when it is empty, then stores the value. The translation
 * update itself is the caller's.
 */
export function planTeaserWrite(input: {
  readonly teaser: string;
  readonly sourceTeaserManual: string | null;
}): TeaserWritePlan {
  return {
    emptySourceTranslation: !input.sourceTeaserManual,
    teaserManual: input.teaser,
  };
}

/**
 * `_compute_comment_count` (:221-229): the read_group count per post, zero
 * when a post has no comments.
 */
export function computeCommentCounts(
  countByPost: ReadonlyMap<number, number> | Readonly<Record<number, number>>,
  postIds: readonly number[],
): Map<number, number> {
  const counts =
    countByPost instanceof Map
      ? countByPost
      : new Map(Object.entries(countByPost).map(([id, count]) => [Number(id), count]));
  return new Map(postIds.map((id) => [id, counts.get(id) ?? 0]));
}

/**
 * `_check_for_action_post_publish` (:251-263): notify the blog when a post
 * goes live for the first time.
 */
export function shouldNotifyPublishedPost(input: {
  readonly forcePublish: boolean;
  readonly websitePublished: boolean;
  readonly active: boolean;
  readonly publishedDate: Date | null;
}): boolean {
  return (input.forcePublish || input.websitePublished) && input.active && !input.publishedDate;
}

/**
 * `write` (:268-272): unarchiving a post also unpublishes it. Only a strict
 * False `active` triggers it, like Odoo's `is False`.
 */
export function computeBlogPostWriteValues<T extends Record<string, unknown>>(
  values: T,
): T | (T & { readonly is_published: false }) {
  if (values.active === false) {
    return { ...values, is_published: false };
  }
  return values;
}

export interface AccessActionInput {
  /** The access user is a portal/public (share) user. */
  readonly userShare: boolean;
  readonly forceWebsite?: boolean;
  readonly websitePublished: boolean;
  readonly websiteUrl: string;
  readonly resId: number;
  /** The action super() would return. */
  readonly fallbackAction: Readonly<Record<string, unknown>>;
}

/**
 * `_get_access_action` (:274-287): a share user on an unpublished post keeps
 * the classic backend action; everybody else is redirected to the website.
 * Choosing the user from access_uid is the caller's.
 */
export function planAccessAction(input: AccessActionInput): Record<string, unknown> {
  if (!input.forceWebsite && input.userShare && !input.websitePublished) {
    return { ...input.fallbackAction };
  }
  return {
    type: 'ir.actions.act_url',
    url: input.websiteUrl,
    target: 'self',
    target_type: 'public',
    res_id: input.resId,
  };
}

export type RecipientGroup = readonly [
  groupName: string,
  groupMethod: string,
  groupData: Readonly<Record<string, unknown>>,
];

/**
 * `_notify_get_recipients_groups` (:289-299): on a published post every
 * group gets the access button.
 */
export function applyPublishedRecipientGroups(
  groups: readonly RecipientGroup[],
  websitePublished: boolean,
): [string, string, Record<string, unknown>][] {
  return groups.map(([name, method, data]) => [
    name,
    method,
    websitePublished ? { ...data, has_button_access: true } : { ...data },
  ]);
}

/** `_notify_thread_by_inbox` (:301-307): comments are not tracked as needaction. */
export function shouldNotifyThreadByInbox(messageType: string): boolean {
  return messageType !== 'comment';
}

/**
 * `_mail_get_operation_for_mail_message_operation` (:322-330): an external
 * user creating a message while the comment option is off gets a write
 * instead. Returns null when super() applies.
 */
export function overrideMailOperation(input: {
  readonly messageOperation: string;
  readonly isInternal: boolean;
  readonly commentsEnabled: boolean;
}): 'write' | null {
  if (input.messageOperation === 'create' && !input.isInternal && !input.commentsEnabled) {
    return 'write';
  }
  return null;
}

/** `_get_customer_portal_message_types` (:391-392). */
export const CUSTOMER_PORTAL_MESSAGE_TYPES = ['comment', 'email'] as const;

/** author_avatar_sync_plugin.js: the partner avatar image path. */
export function computeAuthorAvatarUrl(partnerId: number): string {
  return `/web/image/res.partner/${partnerId}/avatar_1024`;
}

export interface BlogTagValue {
  readonly id: number;
  readonly name: string;
}

export interface BlogSearchResultExtra {
  /** blog.tag.read(['name']) of the post. */
  readonly tags: readonly BlogTagValue[];
  readonly imageUrl: string;
}

/**
 * `_search_render_results` (:384-389): each result row gains the post's tag
 * names and image url. The reads are the caller's.
 */
export function enrichBlogSearchResults<T extends Record<string, unknown>>(
  resultsData: readonly T[],
  extras: readonly BlogSearchResultExtra[],
): (T & { tag_ids: { id: number; name: string }[]; image_url: string })[] {
  return resultsData.map((data, index) => {
    const extra = extras[index] ?? { tags: [], imageUrl: '' };
    return {
      ...data,
      tag_ids: extra.tags.map(({ id, name }) => ({ id, name })),
      image_url: extra.imageUrl,
    };
  });
}
