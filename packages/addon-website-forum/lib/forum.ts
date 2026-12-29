// Pure ports of forum.forum behavior.
// Source: odoo-old/addons/website_forum/models/forum_forum.py (pinned
// 67611077d3ee)
//   _get_default_welcome_message      :30-57
//   _compute_website_url              :145-149
//   _get_breadcrumb_items             :151-156
//   _compute_can_access               :168-188
//   _search_can_access                :190-204
//   _compute_has_pending_post         :206-219
//   _compute_can_moderate             :221-224
//   _compute_tag_most_used_ids        :226-246
//   _compute_tag_unused_ids           :248-256
//   _compute_last_post_id             :258-266
//   _compute_forum_statistics         :268-288
//   _compute_count_posts_waiting_validation :290-293
//   _compute_count_flagged_posts      :295-302
//   write (privacy reset, post archive) :318-337
//   _tag_to_write_vals                :348-367
//   _get_tags_first_char              :369-379
// The ORM searches, reads and writes stay in the caller.

import { MOST_USED_TAGS_COUNT, type ForumPrivacy } from './forum-config';
import type { BreadcrumbItem } from './types';

/** `_compute_website_url` (:145-149): only records with an id get a URL. */
export function forumWebsiteUrl(hasId: boolean, slug: string): string | false {
  return hasId ? `/forum/${slug}` : false;
}

/** `_get_breadcrumb_items` (:151-156). */
export function forumBreadcrumbItems(
  baseItems: readonly BreadcrumbItem[],
  isDetailPage: boolean,
  forumName: string,
  forumUrl: string,
  forumsLabel = 'Forums',
): BreadcrumbItem[] {
  const items = [...baseItems, [forumsLabel, '/forum'] as BreadcrumbItem];
  if (isDetailPage) {
    items.push([forumName, forumUrl]);
  }
  return items;
}

export interface ForumAccessValues {
  readonly isAdmin: boolean;
  readonly isPublic: boolean;
  readonly privacy: ForumPrivacy;
  readonly authorizedGroupId: number | false;
  readonly userGroupIds: readonly number[];
}

/** `_compute_can_access` (:168-188). */
export function computeCanAccess(values: ForumAccessValues): boolean {
  if (values.isAdmin) {
    return true;
  }
  if (values.isPublic) {
    return values.privacy === 'public';
  }
  return (
    values.privacy === 'public' ||
    values.privacy === 'connected' ||
    (values.privacy === 'private' &&
      values.authorizedGroupId !== false &&
      values.userGroupIds.includes(values.authorizedGroupId))
  );
}

/** `_search_can_access` (:190-204): only `('=', True)` is supported. */
export function canAccessSearchSupported(operator: string, value: unknown): boolean {
  return operator === '=' && value === true;
}

export interface PendingPostValues {
  readonly forumId: number;
  readonly createUid: number;
  readonly state: string;
  readonly parentId: number | false;
}

/** `_compute_has_pending_post` (:206-219): a pending root post by the user. */
export function computeHasPendingPost(
  posts: readonly PendingPostValues[],
  userId: number,
): boolean {
  return posts.some(
    (post) => post.createUid === userId && post.state === 'pending' && !post.parentId,
  );
}

/** `_compute_can_moderate` (:221-224). */
export function computeCanModerate(karma: number, karmaModerate: number): boolean {
  return karma >= karmaModerate;
}

export interface ForumTagValues {
  readonly id: number;
  readonly name: string;
  readonly postsCount: number;
}

export function compareStrings(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  return left > right ? 1 : 0;
}

/** `_compute_tag_most_used_ids` (:226-246): top tags by posts, then name, then id. */
export function computeTagMostUsedIds(
  tags: readonly ForumTagValues[],
  limit: number = MOST_USED_TAGS_COUNT,
): number[] {
  return tags
    .filter((tag) => tag.postsCount > 0)
    .sort(
      (left, right) =>
        right.postsCount - left.postsCount ||
        compareStrings(left.name, right.name) ||
        left.id - right.id,
    )
    .slice(0, limit)
    .map((tag) => tag.id);
}

/** `_compute_tag_unused_ids` (:248-256). */
export function computeTagUnusedIds(tags: readonly ForumTagValues[]): number[] {
  return tags.filter((tag) => tag.postsCount === 0).map((tag) => tag.id);
}

export interface LastPostValues {
  readonly id: number;
  readonly parentId: number | false;
  readonly state: string;
}

/** `_compute_last_post_id` (:258-266): max id of active root posts. */
export function computeLastPostId(posts: readonly LastPostValues[]): number | false {
  let lastId: number | false = false;
  for (const post of posts) {
    if (!post.parentId && post.state === 'active' && (lastId === false || post.id > lastId)) {
      lastId = post.id;
    }
  }
  return lastId;
}

export interface ForumStatisticsRow {
  readonly count: number;
  readonly viewsSum: number;
  readonly childCountSum: number;
  readonly favouriteCountSum: number;
}

export interface ForumStatistics {
  readonly totalPosts: number;
  readonly totalViews: number;
  readonly totalAnswers: number;
  readonly totalFavorites: number;
}

/** `_compute_forum_statistics` (:268-288): rows of one forum summed. */
export function computeForumStatistics(rows: readonly ForumStatisticsRow[]): ForumStatistics {
  let totalPosts = 0;
  let totalViews = 0;
  let totalAnswers = 0;
  let totalFavorites = 0;
  for (const row of rows) {
    totalPosts += row.count;
    totalViews += row.viewsSum;
    totalAnswers += row.childCountSum;
    totalFavorites += row.favouriteCountSum ? 1 : 0;
  }
  return { totalPosts, totalViews, totalAnswers, totalFavorites };
}

export interface PostStateValues {
  readonly state: string;
}

/** `_compute_count_posts_waiting_validation` (:290-293). */
export function computeCountPostsWaitingValidation(posts: readonly PostStateValues[]): number {
  return posts.filter((post) => post.state === 'pending').length;
}

/** `_compute_count_flagged_posts` (:295-302). */
export function computeCountFlaggedPosts(posts: readonly PostStateValues[]): number {
  return posts.filter((post) => post.state === 'flagged').length;
}

export interface ForumWriteValues {
  readonly privacy?: string;
  readonly authorizedGroupId?: number | false;
  readonly [key: string]: unknown;
}

/** `write` (:318-325): public/connected forums have no authorized group. */
export function normalizeForumWriteValues(values: ForumWriteValues): ForumWriteValues {
  if (values.privacy === 'public' || values.privacy === 'connected') {
    return { ...values, authorizedGroupId: false };
  }
  return values;
}

export interface ToggleAnswerValues {
  readonly id: number;
  readonly state: string;
  readonly parentState: string | false;
}

/**
 * `write` (:326-337): archiving follows the forum; reactivating keeps
 * offensive posts and answers of offensive questions archived.
 */
export function forumAnswersToToggle(
  answers: readonly ToggleAnswerValues[],
  active: boolean,
): number[] {
  if (!active) {
    return answers.map((answer) => answer.id);
  }
  return answers
    .filter((answer) => answer.state !== 'offensive' && answer.parentState !== 'offensive')
    .map((answer) => answer.id);
}
