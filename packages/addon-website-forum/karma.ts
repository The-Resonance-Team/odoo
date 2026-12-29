// Public entry point: forum karma rights, votes and comment conversions.
// docs/diff/website_forum.md maps every method.

export {
  checkAnswerParentState,
  checkParentCanAcceptPost,
  computePostKarmaRights,
  isPostPending,
  postAccessKarmaError,
  postUnlinkKarmaError,
  postWriteKarmaError,
  postWriteTrustedKeys,
} from './lib/post-rights';
export type {
  AnswerParentValues,
  ForumKarmaValues,
  ParentAcceptValues,
  PostAccessValues,
  PostKarmaRights,
  PostKarmaRightsValues,
  PostWriteKeysValues,
  PostWriteValues,
} from './lib/post-rights';

export {
  VOTE_DEFAULTS,
  VOTE_SELECTION,
  checkVoteGeneralRights,
  checkVoteKarmaRights,
  isOwnPost,
  nextVoteValue,
  normalizeVoteValues,
  voteDownvoteArg,
  voteKarmaValue,
  voteResult,
  voteUpdateKarma,
  voteUpvoteArg,
} from './lib/vote';
export type {
  KarmaValue,
  VoteGeneralRightsValues,
  VoteKarmaRightsValues,
  VoteResult,
  VoteUpdate,
  VoteUpdateValues,
  VoteValue,
  VoteValues,
} from './lib/vote';

export {
  commentCreateKarmaError,
  commentNotificationQuestionId,
  commentNotificationSubject,
  commentUnlinkKarmaError,
  commentWriteKarmaError,
  convertAnswerToCommentPlan,
  convertCommentToAnswerPlan,
  unlinkCommentKarmaError,
} from './lib/comments';
export type {
  CommentAccessValues,
  ConvertAnswerPlan,
  ConvertAnswerValues,
  ConvertCommentPlan,
  ConvertCommentValues,
  UnlinkCommentValues,
} from './lib/comments';
