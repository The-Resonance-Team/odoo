// Pure ports of forum.post.comment access checks and conversion plans.
// Source: odoo-old/addons/website_forum/models/forum_post_comment.py (pinned
// 67611077d3ee):18-90 and odoo-old/addons/website_forum/models/forum_post.py
// :778-813. The ORM raises the errors and performs the writes; these
// functions return messages and the values to write.

export interface CommentAccessValues {
  readonly isAdmin: boolean;
  readonly canComment: boolean;
  readonly karmaComment: number;
  readonly canEdit: boolean;
  readonly karmaEdit: number;
}

/** `create` (forum_post_comment.py:18-24). */
export function commentCreateKarmaError(values: CommentAccessValues): string | null {
  if (!values.isAdmin && !values.canComment) {
    return `${values.karmaComment} karma required to comment.`;
  }
  return null;
}

/** `write` (forum_post_comment.py:26-34). */
export function commentWriteKarmaError(
  values: CommentAccessValues & { readonly postIdChanged: boolean },
): string | null {
  if (values.postIdChanged) {
    return 'Cannot change the post of a comment.';
  }
  if (!values.isAdmin && !values.canEdit) {
    return `${values.karmaEdit} karma required to edit a comment.`;
  }
  return null;
}

/** `_unlink_if_enough_karma` (forum_post_comment.py:36-38). */
export function commentUnlinkKarmaError(values: CommentAccessValues): string | null {
  if (!values.isAdmin && !values.canEdit) {
    return `${values.karmaEdit} karma required to delete a comment.`;
  }
  return null;
}

export interface ConvertAnswerValues {
  readonly parentId: number | false;
  readonly canCommentConvert: boolean;
  readonly karmaCommentConvert: number;
  /** Already sanitized like the create body (html_sanitize strips style/classes). */
  readonly sanitizedContent: string;
  readonly parentName: string;
}

export interface ConvertAnswerPlan {
  readonly error: string | null;
  readonly comment?: { readonly body: string; readonly postId: number };
  readonly notificationSubject?: string;
}

/** `convert_answer_to_comment` (forum_post.py:778-796). */
export function convertAnswerToCommentPlan(values: ConvertAnswerValues): ConvertAnswerPlan {
  if (!values.parentId) {
    return { error: 'Cannot convert a question to a comment' };
  }
  if (!values.canCommentConvert) {
    return {
      error: `${values.karmaCommentConvert} karma required to convert an answer to a comment.`,
    };
  }
  return {
    error: null,
    comment: { body: values.sanitizedContent, postId: values.parentId },
    notificationSubject: `Answer converted to comment in "${values.parentName}"`,
  };
}

export interface ConvertCommentValues {
  readonly userId: number;
  readonly userKarma: number;
  readonly commentCreateUid: number;
  readonly karmaOwn: number;
  readonly karmaAll: number;
  /** Answer authors of the question (or of the parent question of an answer post). */
  readonly questionChildCreateUids: readonly number[];
  readonly questionId: number;
  readonly questionName: string | false;
  readonly forumId: number;
  readonly commentBody: string;
}

export interface ConvertCommentPlan {
  readonly error: string | null;
  readonly alreadyAnswered?: boolean;
  readonly postValues?: {
    readonly forumId: number;
    readonly content: string;
    readonly parentId: number;
    readonly name: string;
  };
}

/**
 * `_convert_to_answer` (forum_post_comment.py:40-80): the author's own
 * threshold applies to the author, else the all threshold; Odoo's
 * `is_author and karma_own or karma_all` falls back to karma_all for a zero
 * own threshold.
 */
export function convertCommentToAnswerPlan(values: ConvertCommentValues): ConvertCommentPlan {
  const isAuthor = values.commentCreateUid === values.userId;
  const karmaConvert = (isAuthor && values.karmaOwn) || values.karmaAll;
  if (values.userKarma < karmaConvert) {
    if (isAuthor && values.karmaOwn < values.karmaAll) {
      return {
        error: `${values.karmaOwn} karma required to convert your comment to an answer.`,
      };
    }
    return { error: `${values.karmaAll} karma required to convert a comment to an answer.` };
  }
  if (values.questionChildCreateUids.includes(values.commentCreateUid)) {
    return { error: null, alreadyAnswered: true };
  }
  return {
    error: null,
    postValues: {
      forumId: values.forumId,
      content: values.commentBody,
      parentId: values.questionId,
      name: `Re: ${values.questionName || ''}`,
    },
  };
}

export interface UnlinkCommentValues {
  readonly userId: number;
  readonly commentCreateUid: number;
  readonly userKarma: number;
  readonly karmaOwn: number;
  readonly karmaAll: number;
}

/** `unlink_comment` (forum_post.py:798-813): own/all depends on the comment author. */
export function unlinkCommentKarmaError(values: UnlinkCommentValues): string | null {
  const karmaRequired =
    values.commentCreateUid === values.userId ? values.karmaOwn : values.karmaAll;
  if (values.userKarma < karmaRequired) {
    return `${karmaRequired} karma required to delete a comment.`;
  }
  return null;
}

/** `_notify_followers` (forum_post_comment.py:82-90): the question to notify. */
export function commentNotificationQuestionId(
  postParentId: number | false,
  postId: number,
): number {
  return postParentId || postId;
}

/** `_notify_followers` default subject. */
export function commentNotificationSubject(questionName: string): string {
  return `New comment in ${questionName}`;
}
