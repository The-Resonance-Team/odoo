// Pure ports of forum.post computes.
// Source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee)
//   _get_current_partner       :203-209
//   _check_parent_id           :211-214
//   _compute_plain_content     :216-219
//   _compute_website_url       :221-226
//   _compute_relevancy         :228-235
//   _compute_user_vote         :237-242
//   _compute_vote_count        :244-252
//   _compute_user_favourite    :254-256
//   _search_user_favourite     :265-270
//   _compute_favorite_count    :272-275
//   _compute_self_reply        :277-280
//   _compute_child_count       :282-285
//   _compute_uid_has_answered  :287-290
//   _compute_has_validated_answer :292-295
//   _search_can_view           :330-333
//   _default_website_meta      :355-366
//   _get_breadcrumb_items      :827-836
// The ORM searches and writes stay in the caller.

import type { BreadcrumbItem, SelectionEntry } from './types';

export const POST_STATE_SELECTION: readonly SelectionEntry[] = [
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Waiting Validation' },
  { value: 'close', label: 'Closed' },
  { value: 'offensive', label: 'Offensive' },
  { value: 'flagged', label: 'Flagged' },
];

export interface CurrentPartnerValues {
  readonly userActive: boolean;
  readonly partnerId: number;
  readonly publicPartnerId: number | false | undefined;
}

/** `_get_current_partner` (:203-209): an inactive user is the public partner. */
export function getCurrentPartner(values: CurrentPartnerValues): number | false {
  return values.userActive ? values.partnerId : (values.publicPartnerId ?? false);
}

/**
 * `_check_parent_id` (:211-214) through `_has_cycle`: walking the proposed
 * parent chain reaches the post itself.
 */
export function hasParentCycle(
  postId: number,
  proposedParentId: number | false,
  parentOf: (id: number) => number | false,
): boolean {
  let current: number | false = proposedParentId;
  const seen = new Set<number>();
  while (current !== false) {
    if (current === postId) {
      return true;
    }
    if (seen.has(current)) {
      return false;
    }
    seen.add(current);
    current = parentOf(current);
  }
  return false;
}

/** `_compute_plain_content` (:216-219): plain text of the HTML, first 500 chars. */
export function computePlainContent(
  content: string | false | null | undefined,
  toPlainText: (html: string) => string,
): string | false {
  return content ? toPlainText(content).slice(0, 500) : false;
}

export interface PostUrlValues {
  readonly id: number | false;
  readonly parentId: number | false;
  readonly forumSlug: string;
  readonly postSlug: string;
}

/** `_compute_website_url` (:221-226): answers get an anchor. */
export function computePostWebsiteUrl(values: PostUrlValues): string | false {
  if (!values.id) {
    return false;
  }
  const anchor = values.parentId ? `#answer_${values.id}` : '';
  return `/forum/${values.forumSlug}/${values.postSlug}${anchor}`;
}

export interface RelevancyValues {
  readonly voteCount: number;
  readonly createDate: Date | false | null;
  /** `datetime.today()`, in the same clock as createDate. */
  readonly today: Date;
  readonly relevancyPostVote: number;
  readonly relevancyTimeDecay: number;
}

/**
 * `_compute_relevancy` (:228-235): sign of the vote count times
 * |votes - 1|^postVote over (days + 2)^timeDecay. Python's timedelta days floor
 * negative differences too.
 */
export function computeRelevancy(values: RelevancyValues): number {
  if (!values.createDate) {
    return 0;
  }
  const days = Math.floor((values.today.getTime() - values.createDate.getTime()) / 86_400_000);
  const sign = values.voteCount < 0 ? -1 : 1;
  return (
    sign *
    (Math.abs(values.voteCount - 1) ** values.relevancyPostVote /
      (days + 2) ** values.relevancyTimeDecay)
  );
}

export interface VoteRow {
  readonly vote: string;
  readonly postId: number;
}

/** `_compute_user_vote` (:237-242): the current user's vote, or 0. */
export function computeUserVote(votes: readonly VoteRow[], postId: number): number {
  const vote = votes.find((row) => row.postId === postId);
  return vote ? Number(vote.vote) : 0;
}

export interface VoteCountRow {
  readonly postId: number;
  readonly vote: string;
  readonly count: number;
}

/** `_compute_vote_count` (:244-252): upvotes minus downvotes. */
export function computeVoteCount(rows: readonly VoteCountRow[], postId: number): number {
  return rows
    .filter((row) => row.postId === postId)
    .reduce((total, row) => total + row.count * Number(row.vote), 0);
}

/** `_compute_user_favourite` (:254-256). */
export function computeUserFavourite(userId: number, favouriteUserIds: readonly number[]): boolean {
  return favouriteUserIds.includes(userId);
}

/** `_search_user_favourite` (:265-270): only `('in', (True,))` is supported. */
export function isUserFavouriteSearch(operator: string, value: unknown): boolean {
  return operator === 'in' && Array.isArray(value) && value.length === 1 && value[0] === true;
}

/** `_compute_favorite_count` (:272-275). */
export function computeFavoriteCount(favouriteUserIds: readonly number[]): number {
  return favouriteUserIds.length;
}

/** `_compute_is_follower` (:187-193), shared with forum.tag (:45-52). */
export function computeIsFollower(followerIds: readonly number[], partnerId: number): boolean {
  return followerIds.includes(partnerId);
}

/** `_inverse_is_follower` (:195-201), shared with forum.tag (:54-60). */
export function inverseFollowerIds(
  followerIds: readonly number[],
  partnerId: number,
  isFollower: boolean,
): number[] {
  if (isFollower) {
    return followerIds.includes(partnerId) ? [...followerIds] : [...followerIds, partnerId];
  }
  return followerIds.filter((id) => id !== partnerId);
}

/** `_inverse_user_favourite` (:258-263). */
export function inverseUserFavourite(
  favouriteUserIds: readonly number[],
  userId: number,
  userFavourite: boolean,
): number[] {
  if (userFavourite) {
    return favouriteUserIds.includes(userId)
      ? [...favouriteUserIds]
      : [...favouriteUserIds, userId];
  }
  return favouriteUserIds.filter((id) => id !== userId);
}

/** `_compute_self_reply` (:277-280): the answer author is the question author. */
export function computeSelfReply(
  createUid: number | false,
  parentCreateUid: number | false,
): boolean {
  return parentCreateUid === createUid;
}

/** `_compute_child_count` (:282-285). */
export function computeChildCount(childIds: readonly number[]): number {
  return childIds.length;
}

/** `_compute_uid_has_answered` (:287-290). */
export function computeUidHasAnswered(userId: number, childCreateUids: readonly number[]): boolean {
  return childCreateUids.includes(userId);
}

/** `_compute_has_validated_answer` (:292-295). */
export function computeHasValidatedAnswer(childIsCorrect: readonly boolean[]): boolean {
  return childIsCorrect.some(Boolean);
}

/** `_search_can_view` (:330-333): only `('in', (True,))` is supported. */
export function isCanViewSearch(operator: string, value: unknown): boolean {
  return operator === 'in' && Array.isArray(value) && value.length === 1 && value[0] === true;
}

export interface WebsiteMetaValues {
  readonly name: string;
  readonly plainContent: string | false;
  readonly imageUrl: string;
}

export interface WebsiteMeta {
  readonly defaultOpengraph: Readonly<Record<string, string>>;
  readonly defaultTwitter: Readonly<Record<string, string>>;
  readonly defaultMetaDescription: string | false;
}

/** `_default_website_meta` (:355-366); the caller merges it into the base meta. */
export function defaultWebsiteMeta(values: WebsiteMetaValues): WebsiteMeta {
  return {
    defaultOpengraph: {
      'og:title': values.name,
      'og:description': values.plainContent || '',
      'og:image': values.imageUrl,
    },
    defaultTwitter: { 'twitter:card': 'summary' },
    defaultMetaDescription: values.plainContent,
  };
}

/** `_get_breadcrumb_items` (:827-836). */
export function forumPostBreadcrumbItems(
  baseItems: readonly BreadcrumbItem[],
  isDetailPage: boolean,
  forumName: string,
  forumSlug: string,
  postName: string,
  postUrl: string,
  forumsLabel = 'Forums',
): BreadcrumbItem[] {
  const items = [
    ...baseItems,
    [forumsLabel, '/forum'] as BreadcrumbItem,
    [forumName, `/forum/${forumSlug}`] as BreadcrumbItem,
  ];
  if (isDetailPage) {
    items.push([postName, postUrl]);
  }
  return items;
}
