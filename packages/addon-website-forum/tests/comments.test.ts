import { describe, expect, test } from 'bun:test';

import {
  commentCreateKarmaError,
  commentNotificationQuestionId,
  commentNotificationSubject,
  commentUnlinkKarmaError,
  commentWriteKarmaError,
  convertAnswerToCommentPlan,
  convertCommentToAnswerPlan,
  unlinkCommentKarmaError,
} from '../karma';

// Odoo 20 source: odoo-old/addons/website_forum/models/forum_post_comment.py
// (pinned 67611077d3ee):18-90 and
// odoo-old/addons/website_forum/models/forum_post.py:778-813
// Odoo tests: odoo-old/addons/website_forum/tests/test_forum_karma_access.py
// (test_comment, test_comment_crash, test_convert_answer_to_comment,
// test_convert_answer_to_comment_crash).

const access = {
  isAdmin: false,
  canComment: false,
  karmaComment: 10,
  canEdit: false,
  karmaEdit: 20,
};

describe('comment access checks', () => {
  test('create needs comment karma (:18-24)', () => {
    expect(commentCreateKarmaError(access)).toBe('10 karma required to comment.');
    expect(commentCreateKarmaError({ ...access, canComment: true })).toBeNull();
    expect(commentCreateKarmaError({ ...access, isAdmin: true })).toBeNull();
  });

  test('the post of a comment cannot change (:26-34)', () => {
    expect(commentWriteKarmaError({ ...access, isAdmin: true, postIdChanged: true })).toBe(
      'Cannot change the post of a comment.',
    );
    expect(commentWriteKarmaError({ ...access, postIdChanged: false })).toBe(
      '20 karma required to edit a comment.',
    );
    expect(commentWriteKarmaError({ ...access, postIdChanged: false, canEdit: true })).toBeNull();
  });

  test('delete uses the edit karma (:36-38)', () => {
    expect(commentUnlinkKarmaError(access)).toBe('20 karma required to delete a comment.');
    expect(commentUnlinkKarmaError({ ...access, canEdit: true })).toBeNull();
  });
});

describe('convertAnswerToCommentPlan (forum_post.py:778-796)', () => {
  test('a question cannot become a comment', () => {
    // test_forum_karma_access.py:275-292 (test_convert_answer_to_comment_crash).
    expect(
      convertAnswerToCommentPlan({
        parentId: false,
        canCommentConvert: true,
        karmaCommentConvert: 50,
        sanitizedContent: 'body',
        parentName: 'Question',
      }),
    ).toEqual({ error: 'Cannot convert a question to a comment' });
  });

  test('the conversion needs karma', () => {
    expect(
      convertAnswerToCommentPlan({
        parentId: 3,
        canCommentConvert: false,
        karmaCommentConvert: 50,
        sanitizedContent: 'body',
        parentName: 'Question',
      }),
    ).toEqual({ error: '50 karma required to convert an answer to a comment.' });
  });

  test('the plan carries the sanitized body and the parent', () => {
    // test_forum_karma_access.py:264-273 (test_convert_answer_to_comment).
    expect(
      convertAnswerToCommentPlan({
        parentId: 3,
        canCommentConvert: true,
        karmaCommentConvert: 50,
        sanitizedContent: 'I am an anteater',
        parentName: 'TestQuestion',
      }),
    ).toEqual({
      error: null,
      comment: { body: 'I am an anteater', postId: 3 },
      notificationSubject: 'Answer converted to comment in "TestQuestion"',
    });
  });
});

describe('convertCommentToAnswerPlan (forum_post_comment.py:40-80)', () => {
  const base = {
    userId: 5,
    userKarma: 60,
    commentCreateUid: 5,
    karmaOwn: 50,
    karmaAll: 500,
    questionChildCreateUids: [9],
    questionId: 3,
    questionName: 'Question',
    forumId: 1,
    commentBody: '<p>body</p>',
  };

  test('the own threshold applies to the author', () => {
    expect(convertCommentToAnswerPlan(base).postValues).toEqual({
      forumId: 1,
      content: '<p>body</p>',
      parentId: 3,
      name: 'Re: Question',
    });
  });

  test('a zero own threshold falls back to the all threshold (Python and/or)', () => {
    // The check uses karma_all, but the message branch still tests the zero own
    // threshold (0 < 500), so Odoo reports the own threshold.
    expect(convertCommentToAnswerPlan({ ...base, karmaOwn: 0, userKarma: 60 })).toEqual({
      error: '0 karma required to convert your comment to an answer.',
    });
    expect(convertCommentToAnswerPlan({ ...base, karmaOwn: 0, userKarma: 500 }).error).toBeNull();
  });

  test('the error names the threshold that applies', () => {
    expect(convertCommentToAnswerPlan({ ...base, userKarma: 10 })).toEqual({
      error: '50 karma required to convert your comment to an answer.',
    });
    expect(convertCommentToAnswerPlan({ ...base, commentCreateUid: 7, userKarma: 10 })).toEqual({
      error: '500 karma required to convert a comment to an answer.',
    });
  });

  test('an existing answer by the comment author is not duplicated', () => {
    expect(convertCommentToAnswerPlan({ ...base, questionChildCreateUids: [5] })).toEqual({
      error: null,
      alreadyAnswered: true,
    });
  });

  test('a nameless question still gets the Re prefix', () => {
    expect(convertCommentToAnswerPlan({ ...base, questionName: false }).postValues?.name).toBe(
      'Re: ',
    );
  });
});

describe('unlinkCommentKarmaError (forum_post.py:798-813)', () => {
  test('own and all thresholds follow the comment author', () => {
    const base = { userId: 5, commentCreateUid: 5, userKarma: 49, karmaOwn: 50, karmaAll: 500 };
    expect(unlinkCommentKarmaError(base)).toBe('50 karma required to delete a comment.');
    expect(unlinkCommentKarmaError({ ...base, commentCreateUid: 7 })).toBe(
      '500 karma required to delete a comment.',
    );
    expect(unlinkCommentKarmaError({ ...base, userKarma: 50 })).toBeNull();
  });
});

describe('comment notifications (forum_post_comment.py:82-90)', () => {
  test('the question of an answer post is notified', () => {
    expect(commentNotificationQuestionId(3, 7)).toBe(3);
    expect(commentNotificationQuestionId(false, 7)).toBe(7);
    expect(commentNotificationSubject('Question')).toBe('New comment in Question');
  });
});
