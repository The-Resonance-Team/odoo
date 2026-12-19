// Pure ports of the statistics computes of Odoo 20 website_slides'
// slide.channel. Source: odoo-old/addons/website_slides/models/
// slide_channel.py. The read_group searches and stored-field wiring are ORM
// plumbing; these functions aggregate plain rows.

import type { MemberStatus } from './channel-access';
import { roundHalfEven } from './numbers';

/** Attendee totals derived from the per-status membership counts. */
export interface MembersCounts {
  readonly membersCount: number;
  readonly membersAllCount: number;
  readonly membersEngagedCount: number;
  readonly membersCompletedCount: number;
  readonly membersInvitedCount: number;
}

/**
 * `_compute_members_counts` (slide_channel.py:263-278): engaged attendees are
 * the joined and ongoing ones, completed ones are counted apart, and every
 * attendee (invited included) is in `membersAllCount`.
 */
export function membersCounts(statusCounts: Partial<Record<MemberStatus, number>>): MembersCounts {
  const invited = statusCounts.invited ?? 0;
  const engaged = (statusCounts.joined ?? 0) + (statusCounts.ongoing ?? 0);
  const completed = statusCounts.completed ?? 0;
  return {
    membersInvitedCount: invited,
    membersEngagedCount: engaged,
    membersCompletedCount: completed,
    membersAllCount: invited + engaged + completed,
    membersCount: engaged + completed,
  };
}

/** One published slide row as the channel/category statistics read it. */
export interface SlideStatRow {
  readonly slideCategory: string;
  readonly isPublished: boolean;
  readonly isCategory: boolean;
  readonly active: boolean;
  readonly likes: number;
  readonly dislikes: number;
  readonly totalViews: number;
  readonly completionTime: number;
}

/** The stored statistics fields of a channel (or category). */
export interface SlidesStatistics {
  readonly nbrDocument: number;
  readonly nbrVideo: number;
  readonly nbrInfographic: number;
  readonly nbrArticle: number;
  readonly nbrQuiz: number;
  readonly totalSlides: number;
  readonly totalViews: number;
  readonly totalVotes: number;
  readonly totalTime: number;
}

const SLIDE_CATEGORY_KEYS: Record<string, keyof SlidesStatistics> = {
  document: 'nbrDocument',
  video: 'nbrVideo',
  infographic: 'nbrInfographic',
  article: 'nbrArticle',
  quiz: 'nbrQuiz',
};

/**
 * `slide.channel._compute_slides_statistics` (slide_channel.py:333-354): only
 * active, published, non-category slides count. Votes are likes minus
 * dislikes, views and completion time are summed, and the per-category
 * counters feed `totalSlides`. The category selection is fixed, so an
 * unknown category cannot occur.
 */
export function channelSlidesStatistics(rows: readonly SlideStatRow[]): SlidesStatistics {
  const result = {
    nbrDocument: 0,
    nbrVideo: 0,
    nbrInfographic: 0,
    nbrArticle: 0,
    nbrQuiz: 0,
    totalSlides: 0,
    totalViews: 0,
    totalVotes: 0,
    totalTime: 0,
  };
  for (const row of rows) {
    if (!row.active || !row.isPublished || row.isCategory) continue;
    result.totalVotes += row.likes - row.dislikes;
    result.totalViews += row.totalViews;
    result.totalTime += row.completionTime;
    const key = SLIDE_CATEGORY_KEYS[row.slideCategory];
    if (key) {
      result[key] += 1;
      result.totalSlides += 1;
    }
  }
  return result;
}

/**
 * `slide.channel._compute_user_statistics` (slide_channel.py:369-379): a
 * completed attendee is at 100%, otherwise the percentage of completed slides
 * is rounded (Python round) over `totalSlides or 1`.
 */
export function channelUserStatistics(values: {
  readonly memberStatus: MemberStatus | null;
  readonly completedSlidesCount: number;
  readonly totalSlides: number;
}): { readonly completed: boolean; readonly completion: number } {
  const completed = values.memberStatus === 'completed';
  return {
    completed,
    completion: completed
      ? 100
      : roundHalfEven((100.0 * values.completedSlidesCount) / (values.totalSlides || 1)),
  };
}

/**
 * `_compute_partner_has_new_content` (slide_channel.py:411-427): recent
 * published slides count as new content while at least one of them has not
 * been completed by the current partner.
 */
export function partnerHasNewContent(values: {
  readonly newPublishedSlideIds: readonly bigint[];
  readonly completedSlideIds: readonly bigint[];
}): boolean {
  const completed = new Set(values.completedSlideIds);
  return values.newPublishedSlideIds.some((slideId) => !completed.has(slideId));
}

/**
 * `_compute_website_default_background_image_url`
 * (slide_channel.py:429-432): the cover falls back to a per-type asset.
 */
export function channelBackgroundImageUrl(channelType: string): string {
  return `website_slides/static/src/img/channel-${channelType}-default.jpg`;
}

/**
 * `_compute_prerequisite_user_has_completed` (slide_channel.py:464-476): all
 * prerequisites must be completed courses of the current partner.
 */
export function prerequisiteUserHasCompleted(values: {
  readonly prerequisiteChannelIds: readonly bigint[];
  readonly completedChannelIds: readonly bigint[];
}): boolean {
  const completed = new Set(values.completedChannelIds);
  return values.prerequisiteChannelIds.every((channelId) => completed.has(channelId));
}

/**
 * `_compute_category_and_slide_ids` (slide_channel.py:326-331): the channel's
 * slides split into categories and content, keeping the incoming order.
 */
export function partitionChannelSlides<T extends { readonly isCategory: boolean }>(
  slides: readonly T[],
): { readonly categorySlides: T[]; readonly contentSlides: T[] } {
  return {
    categorySlides: slides.filter((slide) => slide.isCategory),
    contentSlides: slides.filter((slide) => !slide.isCategory),
  };
}
