// Pure ports of forum.post karma rights, access checks and write guards.
// Source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee)
//   _compute_post_karma_rights  :297-328
//   _ensure_parent_can_accept_post :368-380
//   create access checks       :394-410
//   write security checks      :420-483
//   _unlink_if_enough_karma    :499-502
// The ORM raises the errors; these functions return their messages.

export interface ForumKarmaValues {
  readonly karmaAnswerAcceptOwn: number;
  readonly karmaAnswerAcceptAll: number;
  readonly karmaEditOwn: number;
  readonly karmaEditAll: number;
  readonly karmaCloseOwn: number;
  readonly karmaCloseAll: number;
  readonly karmaUnlinkOwn: number;
  readonly karmaUnlinkAll: number;
  readonly karmaCommentOwn: number;
  readonly karmaCommentAll: number;
  readonly karmaCommentConvertOwn: number;
  readonly karmaCommentConvertAll: number;
  readonly karmaFlag: number;
  readonly karmaAsk: number;
  readonly karmaAnswer: number;
  readonly karmaUpvote: number;
  readonly karmaDownvote: number;
  readonly karmaUserBio: number;
  readonly karmaPost: number;
  readonly karmaModerate: number;
  readonly karmaEditor: number;
}

export interface PostKarmaRightsValues {
  readonly isAdmin: boolean;
  readonly userId: number;
  readonly userKarma: number;
  readonly postCreateUid: number;
  readonly parentCreateUid: number | false;
  readonly postActive: boolean;
  readonly postAuthorKarma: number;
  readonly postAuthorWebsitePublished: boolean;
  readonly userVote: number;
  readonly forum: ForumKarmaValues;
}

export interface PostKarmaRights {
  readonly karmaAccept: number;
  readonly karmaEdit: number;
  readonly karmaClose: number;
  readonly karmaUnlink: number;
  readonly karmaComment: number;
  readonly karmaCommentConvert: number;
  readonly karmaFlag: number;
  readonly canAsk: boolean;
  readonly canAnswer: boolean;
  readonly canAccept: boolean;
  readonly canEdit: boolean;
  readonly canClose: boolean;
  readonly canUnlink: boolean;
  readonly canUpvote: boolean;
  readonly canDownvote: boolean;
  readonly canComment: boolean;
  readonly canCommentConvert: boolean;
  readonly canView: boolean;
  readonly canDisplayBiography: boolean;
  readonly canPost: boolean;
  readonly canFlag: boolean;
  readonly canModerate: boolean;
  readonly canUseFullEditor: boolean;
}

/**
 * `_compute_post_karma_rights` (:297-328): own/all karma thresholds depend on
 * the post creator (accept: on the question creator), the rest on the user's
 * karma; up/down voting also opens when the user already voted the other way.
 */
export function computePostKarmaRights(values: PostKarmaRightsValues): PostKarmaRights {
  const { forum, userKarma, isAdmin } = values;
  const isCreator = values.postCreateUid === values.userId;

  const karmaAccept =
    values.parentCreateUid === values.userId
      ? forum.karmaAnswerAcceptOwn
      : forum.karmaAnswerAcceptAll;
  const karmaEdit = isCreator ? forum.karmaEditOwn : forum.karmaEditAll;
  const karmaClose = isCreator ? forum.karmaCloseOwn : forum.karmaCloseAll;
  const karmaUnlink = isCreator ? forum.karmaUnlinkOwn : forum.karmaUnlinkAll;
  const karmaComment = isCreator ? forum.karmaCommentOwn : forum.karmaCommentAll;
  const karmaCommentConvert = isCreator
    ? forum.karmaCommentConvertOwn
    : forum.karmaCommentConvertAll;
  const karmaFlag = forum.karmaFlag;

  const canAsk = isAdmin || userKarma >= forum.karmaAsk;
  const canAnswer = isAdmin || userKarma >= forum.karmaAnswer;
  const canAccept = isAdmin || userKarma >= karmaAccept;
  const canEdit = isAdmin || userKarma >= karmaEdit;
  const canClose = isAdmin || userKarma >= karmaClose;
  const canUnlink = isAdmin || userKarma >= karmaUnlink;
  const canUpvote = isAdmin || userKarma >= forum.karmaUpvote || values.userVote === -1;
  const canDownvote = isAdmin || userKarma >= forum.karmaDownvote || values.userVote === 1;
  const canComment = isAdmin || userKarma >= karmaComment;
  const canCommentConvert = isAdmin || userKarma >= karmaCommentConvert;
  const canView = canClose || (values.postActive && (values.postAuthorKarma > 0 || isCreator));
  const canDisplayBiography =
    isAdmin || (values.postAuthorKarma >= forum.karmaUserBio && values.postAuthorWebsitePublished);
  const canPost = isAdmin || userKarma >= forum.karmaPost;
  const canFlag = isAdmin || userKarma >= forum.karmaFlag;
  const canModerate = isAdmin || userKarma >= forum.karmaModerate;
  const canUseFullEditor = isAdmin || userKarma >= forum.karmaEditor;

  return {
    karmaAccept,
    karmaEdit,
    karmaClose,
    karmaUnlink,
    karmaComment,
    karmaCommentConvert,
    karmaFlag,
    canAsk,
    canAnswer,
    canAccept,
    canEdit,
    canClose,
    canUnlink,
    canUpvote,
    canDownvote,
    canComment,
    canCommentConvert,
    canView,
    canDisplayBiography,
    canPost,
    canFlag,
    canModerate,
    canUseFullEditor,
  };
}

export interface ParentAcceptValues {
  readonly parentState: string;
  readonly mode: string;
  /** Create uids of the parent's active answers, excluding the post checked. */
  readonly siblingCreateUids: readonly number[];
  readonly postCreateUid: number;
}

/** `_ensure_parent_can_accept_post` (:368-380). */
export function checkParentCanAcceptPost(values: ParentAcceptValues): string | null {
  if (values.parentState === 'flagged') {
    return 'Posting answer on a [Flagged] question is not possible.';
  }
  if (values.mode === 'questions' && values.siblingCreateUids.includes(values.postCreateUid)) {
    return 'You can post only one answer.';
  }
  return null;
}

export interface AnswerParentValues {
  readonly parentState: string;
  readonly parentActive: boolean;
}

/** `create` (:394-399): no answer on a deleted or closed question. */
export function checkAnswerParentState(values: AnswerParentValues): string | null {
  if (values.parentState === 'close' || !values.parentActive) {
    return 'Posting answer on a [Deleted] or [Closed] question is not possible.';
  }
  return null;
}

export interface PostAccessValues {
  readonly isQuestion: boolean;
  readonly canAsk: boolean;
  readonly canAnswer: boolean;
  readonly karmaAsk: number;
  readonly karmaAnswer: number;
}

/** `create` (:401-408): the karma access error of a question or answer. */
export function postAccessKarmaError(values: PostAccessValues): string | null {
  if (values.isQuestion && !values.canAsk) {
    return `${values.karmaAsk} karma required to create a new question.`;
  }
  if (!values.isQuestion && !values.canAnswer) {
    return `${values.karmaAnswer} karma required to answer a question.`;
  }
  return null;
}

/** `create` (:408-409): a question below the post karma waits for validation. */
export function isPostPending(isQuestion: boolean, canPost: boolean): boolean {
  return isQuestion && !canPost;
}

const TRUSTED_KEYS = ['active', 'is_correct', 'tag_ids', 'is_follower', 'user_favourite'];

export interface PostWriteKeysValues {
  readonly state?: string;
}

/** `write` (:424-437): the keys trusted without a generic edit right. */
export function postWriteTrustedKeys(values: PostWriteKeysValues): string[] {
  const trusted = [...TRUSTED_KEYS];
  if (values.state === 'active' || values.state === 'close') {
    trusted.push('state', 'closed_uid', 'closed_date', 'closed_reason_id');
  } else if (values.state === 'flagged') {
    trusted.push('state', 'flag_user_id');
  }
  return trusted;
}

export interface PostWriteValues {
  readonly state?: string;
  readonly active?: boolean;
  readonly isCorrect?: boolean;
  readonly tagIdsChanged: boolean;
  readonly writtenKeys: readonly string[];
  readonly postState: string;
  readonly canModerate: boolean;
  readonly karmaModerate: number;
  readonly canClose: boolean;
  readonly karmaClose: number;
  readonly canFlag: boolean;
  readonly karmaFlag: number;
  readonly canUnlink: boolean;
  readonly karmaUnlink: number;
  readonly canAccept: boolean;
  readonly karmaAccept: number;
  readonly karmaEditRetag: number;
  readonly userKarma: number;
  readonly canEdit: boolean;
  readonly karmaEdit: number;
}

/**
 * `write` (:420-483): the first AccessError message of the write, or null.
 * The caller applies the karma changes of is_correct and state separately.
 */
export function postWriteKarmaError(values: PostWriteValues): string | null {
  if (values.postState === 'flagged' && !values.canModerate) {
    return `${values.karmaModerate} karma required to update a flagged post.`;
  }
  if (values.state === 'active' || values.state === 'close') {
    if (!values.canClose) {
      return `${values.karmaClose} karma required to close or reopen a post.`;
    }
  } else if (values.state === 'flagged' && !values.canFlag) {
    return `${values.karmaFlag} karma required to flag a post.`;
  }
  if (values.active !== undefined && !values.canUnlink) {
    return `${values.karmaUnlink} karma required to delete or reactivate a post.`;
  }
  if (values.isCorrect !== undefined && !values.canAccept) {
    return `${values.karmaAccept} karma required to accept or refuse an answer.`;
  }
  if (values.tagIdsChanged && values.userKarma < values.karmaEditRetag) {
    return `${values.karmaEditRetag} karma required to retag.`;
  }
  const trusted = new Set(postWriteTrustedKeys({ state: values.state }));
  if (values.writtenKeys.some((key) => !trusted.has(key)) && !values.canEdit) {
    return `${values.karmaEdit} karma required to edit a post.`;
  }
  return null;
}

/** `_unlink_if_enough_karma` (:499-502). */
export function postUnlinkKarmaError(canUnlink: boolean, karmaUnlink: number): string | null {
  return canUnlink ? null : `${karmaUnlink} karma required to unlink a post.`;
}
