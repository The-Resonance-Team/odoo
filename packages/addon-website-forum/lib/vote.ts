// Pure ports of forum.post.vote behavior and the forum vote routes.
// Source: odoo-old/addons/website_forum/models/forum_post_vote.py (pinned
// 67611077d3ee):35-126 and
// odoo-old/addons/website_forum/models/forum_post.py:763-776,
// odoo-old/addons/website_forum/controllers/website_forum.py:525-539.
// The ORM raises the errors; these functions return their messages, and
// translated labels are the caller's.

export type VoteValue = '1' | '-1' | '0';

export const VOTE_SELECTION = [
  { value: '1', label: '1' },
  { value: '-1', label: '-1' },
  { value: '0', label: '0' },
] as const;

export const VOTE_DEFAULTS = { vote: '1' as VoteValue };

export interface KarmaValue {
  readonly karma: number;
  readonly reason: string;
}

/** `_get_karma_value` (forum_post_vote.py:35-52): karma of the vote change. */
export function voteKarmaValue(
  oldVote: VoteValue,
  newVote: VoteValue,
  upKarma: number,
  downKarma: number,
): KarmaValue {
  const karmaValues: Record<VoteValue, number> = { '-1': downKarma, '0': 0, '1': upKarma };
  const karma = karmaValues[newVote] - karmaValues[oldVote];
  let reason: string;
  if (oldVote === newVote) {
    reason = 'no changes';
  } else if (newVote === '1') {
    reason = 'upvoted';
  } else if (newVote === '-1') {
    reason = 'downvoted';
  } else if (oldVote === '1') {
    reason = 'no more upvoted';
  } else {
    reason = 'no more downvoted';
  }
  return { karma, reason };
}

export interface VoteValues {
  readonly userId?: number;
  readonly recipientId?: number;
  readonly [key: string]: unknown;
}

/** `create`/`write` (forum_post_vote.py:54-70, 72-88): the owner cannot be set. */
export function normalizeVoteValues(values: VoteValues, isAdmin: boolean): VoteValues {
  if (isAdmin) {
    return values;
  }
  const { userId: _userId, recipientId: _recipientId, ...rest } = values;
  return rest;
}

export interface VoteGeneralRightsValues {
  readonly isAdmin: boolean;
  readonly userId: number;
  readonly postCreateUid: number;
  readonly voteUserId: number;
}

/** `_check_general_rights` (forum_post_vote.py:90-102). */
export function checkVoteGeneralRights(values: VoteGeneralRightsValues): string | null {
  if (values.isAdmin) {
    return null;
  }
  if (values.userId === values.postCreateUid) {
    return 'It is not allowed to vote for its own post.';
  }
  if (values.userId !== values.voteUserId) {
    return "It is not allowed to modify someone else's vote.";
  }
  return null;
}

export interface VoteKarmaRightsValues {
  readonly upvote: boolean;
  readonly canUpvote: boolean;
  readonly canDownvote: boolean;
  readonly karmaUpvote: number;
  readonly karmaDownvote: number;
}

/** `_check_karma_rights` (forum_post_vote.py:104-109). */
export function checkVoteKarmaRights(values: VoteKarmaRightsValues): string | null {
  if (values.upvote && !values.canUpvote) {
    return `${values.karmaUpvote} karma required to upvote.`;
  }
  if (!values.upvote && !values.canDownvote) {
    return `${values.karmaDownvote} karma required to downvote.`;
  }
  return null;
}

export interface VoteUpdateValues {
  readonly isAnswer: boolean;
  readonly oldVote: VoteValue;
  readonly newVote: VoteValue;
  readonly questionUpKarma: number;
  readonly questionDownKarma: number;
  readonly answerUpKarma: number;
  readonly answerDownKarma: number;
}

export interface VoteUpdate {
  readonly karma: number;
  readonly reason: string;
  readonly source: string;
}

/** `_vote_update_karma` (forum_post_vote.py:111-126). */
export function voteUpdateKarma(values: VoteUpdateValues): VoteUpdate {
  const upKarma = values.isAnswer ? values.answerUpKarma : values.questionUpKarma;
  const downKarma = values.isAnswer ? values.answerDownKarma : values.questionDownKarma;
  const { karma, reason } = voteKarmaValue(values.oldVote, values.newVote, upKarma, downKarma);
  return {
    karma,
    reason,
    source: `${values.isAnswer ? 'Answer' : 'Question'} ${reason}`,
  };
}

/** `vote` (forum_post.py:763-776): the next value of an existing vote or a new one. */
export function nextVoteValue(existingVote: VoteValue | null, upvote: boolean): VoteValue {
  if (!existingVote) {
    return upvote ? '1' : '-1';
  }
  if (upvote) {
    return existingVote === '-1' ? '0' : '1';
  }
  return existingVote === '1' ? '0' : '-1';
}

export interface VoteResult {
  readonly voteCount: number;
  readonly userVote: VoteValue;
}

/** `vote` return value (forum_post.py:776). */
export function voteResult(voteCount: number, userVote: VoteValue): VoteResult {
  return { voteCount, userVote };
}

/** `post_upvote` (controller :525-531): vote up unless the user already upvoted. */
export function voteUpvoteArg(userVote: number): boolean {
  return userVote <= 0;
}

/** `post_downvote` (controller :532-539): vote down unless the user already downvoted. */
export function voteDownvoteArg(userVote: number): boolean {
  return userVote < 0;
}

/** Both routes return `{'error': 'own_post'}` for the post author. */
export function isOwnPost(userId: number, postCreateUid: number): boolean {
  return userId === postCreateUid;
}
