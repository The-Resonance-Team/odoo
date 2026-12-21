// Pure ports of slide.channel.partner of Odoo 20 website_slides.
// Source: odoo-old/addons/website_slides/models/slide_channel_partner.py.
// The ORM searches, writes, mails and the HMAC secret stay out of scope; the
// completion state machine and the derived values are ported.

import type { MemberStatus } from './channel-access';
import { roundHalfEven } from './numbers';

/**
 * `_compute_completion_date` (slide_channel_partner.py:50-60): completing a
 * course stamps the date, and leaving the completed status clears it again, so
 * the date always agrees with `member_status`.
 */
export function completionDate(values: {
  readonly completionDate: Date | null;
  readonly memberStatus: MemberStatus;
  readonly now: Date;
}): Date | null {
  const completed = values.memberStatus === 'completed';
  if (!values.completionDate) return completed ? values.now : null;
  return completed ? values.completionDate : null;
}

/**
 * `_compute_invitation_link` (slide_channel_partner.py:63-68): the URL used in
 * the invitation mail. The hash is `_get_invitation_hash`, an HMAC over the
 * partner/channel pair with the database secret (odoo/tools/misc.py:1797-1825),
 * so it is an input here.
 */
export function invitationLink(values: {
  readonly baseUrl: string;
  readonly channelId: bigint;
  readonly partnerId: bigint;
  readonly hash: string;
}): string {
  return `${values.baseUrl}/slides/${values.channelId}/invite?invite_partner_id=${values.partnerId}&invite_hash=${values.hash}`;
}

/** The outcome of recomputing one attendee's completion. */
export interface CompletionRecompute {
  readonly completion: number;
  readonly completedSlidesCount: number;
  readonly memberStatus: MemberStatus;
  readonly completedNow: boolean;
  readonly uncompletedNow: boolean;
}

/**
 * `_recompute_completion` (slide_channel_partner.py:106-156): completed and
 * invited attendees are left untouched (returns null). Others get the rounded
 * percentage of completed published slides over the course total, and their
 * status follows it (completed at 100, joined at 0, ongoing between). On an
 * archived channel the percentage is stored but the status is not updated.
 * Crossing 100 triggers the completion hook, and dropping below it the
 * uncompletion hook.
 */
export function recomputeCompletion(values: {
  readonly memberStatus: MemberStatus;
  readonly completion: number;
  readonly completedSlidesCount: number;
  readonly totalSlides: number;
  readonly channelActive: boolean;
}): CompletionRecompute | null {
  if (values.memberStatus === 'completed' || values.memberStatus === 'invited') {
    return null;
  }
  const wasFinished = values.completion === 100;
  const completion = roundHalfEven(
    (100.0 * values.completedSlidesCount) / (values.totalSlides || 1),
  );
  if (!values.channelActive) {
    return {
      completion,
      completedSlidesCount: values.completedSlidesCount,
      memberStatus: values.memberStatus,
      completedNow: false,
      uncompletedNow: false,
    };
  }
  return {
    completion,
    completedSlidesCount: values.completedSlidesCount,
    memberStatus: completion === 100 ? 'completed' : completion === 0 ? 'joined' : 'ongoing',
    completedNow:
      !wasFinished && values.totalSlides > 0 && values.completedSlidesCount >= values.totalSlides,
    uncompletedNow: wasFinished && values.completedSlidesCount < values.totalSlides,
  };
}

/**
 * `_compute_next_slide_id` (slide_channel_partner.py:70-104): the next lesson
 * of an attendee is the first published, active, non-category slide of the
 * channel ordered by `(sequence, id)` that the partner has not completed.
 */
export function nextSlideId(values: {
  readonly slides: readonly {
    readonly id: bigint;
    readonly sequence: number;
    readonly isPublished: boolean;
    readonly active: boolean;
    readonly isCategory: boolean;
  }[];
  readonly completedSlideIds: readonly bigint[];
}): bigint | null {
  const completed = new Set(values.completedSlideIds);
  const next = values.slides
    .filter(
      (slide) => slide.isPublished && slide.active && !slide.isCategory && !completed.has(slide.id),
    )
    .sort((left, right) => {
      if (left.sequence !== right.sequence) return left.sequence - right.sequence;
      return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
    })[0];
  return next?.id ?? null;
}

/**
 * `relativedelta(months=n)` subtraction as Odoo's datetime helper does it:
 * the day is clamped to the last day of the resulting month.
 */
export function subtractMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() - months;
  const first = new Date(
    Date.UTC(
      year,
      month,
      1,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
  const lastDay = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  first.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return first;
}

/**
 * `_gc_slide_channel_partner` (slide_channel_partner.py:268-281): an invited
 * attendee with no completion whose invitation is older than three months
 * (a missing invitation date counts as expired) is garbage collected.
 */
export function isExpiredInvitation(values: {
  readonly memberStatus: MemberStatus;
  readonly completion: number;
  readonly lastInvitationDate: Date | null;
  readonly now: Date;
}): boolean {
  if (values.memberStatus !== 'invited' || values.completion !== 0) return false;
  if (!values.lastInvitationDate) return true;
  return values.lastInvitationDate.getTime() < subtractMonths(values.now, 3).getTime();
}

/** One karma entry of the completion hook. */
export interface CompletionKarmaEntry {
  readonly userId: bigint;
  readonly gain: number;
  readonly sourceChannelId: bigint;
  readonly reason: 'Course Finished' | 'Course Set Uncompleted';
}

/**
 * `_post_completion_update_hook` (slide_channel_partner.py:179-201): when a
 * course is completed each user of its attendees earns the channel finishing
 * karma; uncompleting removes it again. A channel with non-positive karma
 * gives nothing. Odoo batches the entries per user; this returns one entry per
 * (user, channel) in channel order.
 */
export function completionKarmaPlan(values: {
  readonly channels: readonly {
    readonly channelId: bigint;
    readonly karmaGenChannelFinish: number;
    readonly userIds: readonly bigint[];
  }[];
  readonly completed: boolean;
}): CompletionKarmaEntry[] {
  const entries: CompletionKarmaEntry[] = [];
  for (const channel of values.channels) {
    const karma = channel.karmaGenChannelFinish;
    if (karma <= 0) continue;
    for (const userId of channel.userIds) {
      entries.push({
        userId,
        gain: values.completed ? karma : karma * -1,
        sourceChannelId: channel.channelId,
        reason: values.completed ? 'Course Finished' : 'Course Set Uncompleted',
      });
    }
  }
  return entries;
}
