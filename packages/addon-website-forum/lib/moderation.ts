// Pure ports of forum.post moderation actions.
// Source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee)
//   reopen                    :632-651
//   close                     :653-682
//   validate                  :684-701
//   _refuse                   :703-708
//   _flag                     :710-731
//   _mark_as_offensive        :733-748
//   mark_as_offensive_batch   :750-761
// and odoo-old/addons/website_forum/controllers/website_forum.py:616-630.
// The ORM raises the errors and writes the values.

export const REASON_TYPE_SELECTION = [
  { value: 'basic', label: 'Basic' },
  { value: 'offensive', label: 'Offensive' },
] as const;

export const REASON_TYPE_DEFAULT = 'basic';

export interface PostStateInput {
  readonly parentId: number | false;
  readonly state: string;
  readonly canClose: boolean;
}

/** `reopen` guard (:632-635): only closed root posts with close rights. */
export function reopenAllowed(posts: readonly PostStateInput[]): boolean {
  return !posts.some((post) => post.parentId || post.state !== 'close' || !post.canClose);
}

export type ReasonKind = 'spam' | 'offensive' | 'other';

export interface ReasonKarmaValues {
  readonly reasonKind: ReasonKind;
  readonly karmaGenAnswerFlagged: number;
  /** Root posts by the author in the forum, for the first-post multiplier. */
  readonly countPost: number;
}

/** `reopen` karma (:637-651): a reopened spam/offensive question gives karma back. */
export function reopenKarmaDelta(values: ReasonKarmaValues): number {
  if (values.reasonKind === 'other') {
    return 0;
  }
  let karma = values.karmaGenAnswerFlagged;
  if (values.reasonKind === 'spam' && values.countPost === 1) {
    karma *= 10;
  }
  return karma * -1;
}

/** `close` guard (:653-655): only root posts can be closed. */
export function closeAllowed(posts: readonly { readonly parentId: number | false }[]): boolean {
  return !posts.some((post) => post.parentId);
}

/** `close` karma (:656-671): a spam/offensive question costs the author karma. */
export function closeKarmaDelta(values: ReasonKarmaValues): number {
  if (values.reasonKind === 'other') {
    return 0;
  }
  let karma = values.karmaGenAnswerFlagged;
  if (values.reasonKind === 'spam' && values.countPost === 1) {
    karma *= 10;
  }
  return karma;
}

export interface CloseValues {
  readonly reasonId: number;
  readonly userId: number;
  readonly closedDate: string;
}

/** `close` write values (:672-677); closed_date is the formatted server datetime. */
export function closeWriteValues(values: CloseValues): {
  readonly state: 'close';
  readonly closedUid: number;
  readonly closedDate: string;
  readonly closedReasonId: number;
} {
  return {
    state: 'close',
    closedUid: values.userId,
    closedDate: values.closedDate,
    closedReasonId: values.reasonId,
  };
}

/** `validate` access check (:684-687). */
export function validateKarmaError(canModerate: boolean, karmaModerate: number): string | null {
  return canModerate ? null : `${karmaModerate} karma required to validate a post.`;
}

export interface ValidatePlanValues {
  readonly state: string;
  readonly karmaGenQuestionNew: number;
  readonly moderatorId: number;
}

export interface ValidatePlan {
  readonly karmaDelta: number;
  readonly writeValues: {
    readonly state: 'active';
    readonly active: true;
    readonly moderatorId: number;
  };
}

/** `validate` (:688-701): a pending question gets its creation karma on validation. */
export function validatePlan(values: ValidatePlanValues): ValidatePlan {
  return {
    karmaDelta: values.state === 'pending' ? values.karmaGenQuestionNew : 0,
    writeValues: { state: 'active', active: true, moderatorId: values.moderatorId },
  };
}

/** `_refuse` access check (:703-708). */
export function refuseKarmaError(canModerate: boolean, karmaModerate: number): string | null {
  return canModerate ? null : `${karmaModerate} karma required to refuse a post.`;
}

/** `_refuse` write value (:707). */
export function refuseWriteValues(moderatorId: number): { readonly moderatorId: number } {
  return { moderatorId };
}

/** `_flag` access check (:710-712). */
export function flagKarmaError(canFlag: boolean, karmaFlag: number): string | null {
  return canFlag ? null : `${karmaFlag} karma required to flag a post.`;
}

export type FlagOutcome =
  | 'post_already_flagged'
  | 'post_non_flaggable'
  | 'post_flagged_moderator'
  | 'post_flagged_non_moderator';

/** `_flag` result per post (:713-728). */
export function flagOutcome(state: string, canModerate: boolean): FlagOutcome {
  if (state === 'flagged') {
    return 'post_already_flagged';
  }
  if (state === 'active') {
    return canModerate ? 'post_flagged_moderator' : 'post_flagged_non_moderator';
  }
  return 'post_non_flaggable';
}

/** `_flag` write values (:729-730). */
export function flagWriteValues(
  outcome: FlagOutcome,
  userId: number,
): { readonly state: 'flagged'; readonly flagUserId: number } | null {
  return outcome === 'post_flagged_moderator' || outcome === 'post_flagged_non_moderator'
    ? { state: 'flagged', flagUserId: userId }
    : null;
}

/** `_mark_as_offensive` access check (:733-736). */
export function markOffensiveKarmaError(
  canModerate: boolean,
  karmaModerate: number,
): string | null {
  return canModerate ? null : `${karmaModerate} karma required to mark a post as offensive.`;
}

export interface MarkOffensiveValues {
  readonly reasonId: number;
  readonly moderatorId: number;
  readonly closedDate: string;
  readonly karmaGenAnswerFlagged: number;
}

export interface MarkOffensivePlan {
  readonly karmaDelta: number;
  readonly writeValues: {
    readonly state: 'offensive';
    readonly moderatorId: number;
    readonly closedDate: string;
    readonly closedReasonId: number;
    readonly active: false;
  };
}

/** `_mark_as_offensive` (:738-748). */
export function markOffensivePlan(values: MarkOffensiveValues): MarkOffensivePlan {
  return {
    karmaDelta: values.karmaGenAnswerFlagged,
    writeValues: {
      state: 'offensive',
      moderatorId: values.moderatorId,
      closedDate: values.closedDate,
      closedReasonId: values.reasonId,
      active: false,
    },
  };
}

export interface SpamPostValues {
  readonly id: number;
  readonly createUid: number;
  readonly authorCountryId: number | false;
}

/** `mark_as_offensive_batch` (:750-761): the posts selected by the spam key. */
export function filterSpamPosts(
  posts: readonly SpamPostValues[],
  key: string,
  values: readonly number[],
): SpamPostValues[] {
  if (key === 'create_uid') {
    return posts.filter((post) => values.includes(post.createUid));
  }
  if (key === 'country_id') {
    return posts.filter(
      (post) => post.authorCountryId !== false && values.includes(post.authorCountryId),
    );
  }
  if (key === 'post_id') {
    return posts.filter((post) => values.includes(post.id));
  }
  return [];
}

/** `post_accept` queue URL (controller :616-630), by the post state. */
export function moderationQueueUrl(state: string, forumSlug: string): string {
  if (state === 'flagged') {
    return `/forum/${forumSlug}/flagged_queue`;
  }
  if (state === 'offensive') {
    return `/forum/${forumSlug}/offensive_posts`;
  }
  if (state === 'close') {
    return `/forum/${forumSlug}/closed_posts`;
  }
  return `/forum/${forumSlug}/validation_queue`;
}
