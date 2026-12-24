import { describe, expect, test } from 'bun:test';

import {
  checkAnswerParentState,
  checkParentCanAcceptPost,
  computePostKarmaRights,
  isPostPending,
  postAccessKarmaError,
  postUnlinkKarmaError,
  postWriteKarmaError,
  postWriteTrustedKeys,
} from '../karma';
import type { ForumKarmaValues, PostKarmaRightsValues, PostWriteValues } from '../karma';

// Odoo 20 source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee):297-328, :368-380, :394-410, :420-483, :499-502
// Odoo tests: odoo-old/addons/website_forum/tests/test_forum_karma_access.py
// and test_forum_post.py.

export const forumKarma: ForumKarmaValues = {
  karmaAnswerAcceptOwn: 20,
  karmaAnswerAcceptAll: 500,
  karmaEditOwn: 1,
  karmaEditAll: 300,
  karmaCloseOwn: 100,
  karmaCloseAll: 500,
  karmaUnlinkOwn: 500,
  karmaUnlinkAll: 1000,
  karmaCommentOwn: 1,
  karmaCommentAll: 1,
  karmaCommentConvertOwn: 50,
  karmaCommentConvertAll: 500,
  karmaFlag: 500,
  karmaAsk: 3,
  karmaAnswer: 3,
  karmaUpvote: 5,
  karmaDownvote: 50,
  karmaUserBio: 750,
  karmaPost: 100,
  karmaModerate: 1000,
  karmaEditor: 30,
};

function rights(
  overrides: Partial<PostKarmaRightsValues>,
): ReturnType<typeof computePostKarmaRights> {
  return computePostKarmaRights({
    isAdmin: false,
    userId: 5,
    userKarma: 0,
    postCreateUid: 6,
    parentCreateUid: 6,
    postActive: true,
    postAuthorKarma: 0,
    postAuthorWebsitePublished: false,
    userVote: 0,
    forum: forumKarma,
    ...overrides,
  });
}

describe('computePostKarmaRights (_compute_post_karma_rights, :297-328)', () => {
  test('own and all thresholds depend on the creator', () => {
    expect(rights({ postCreateUid: 5 }).karmaEdit).toBe(1);
    expect(rights({ postCreateUid: 6 }).karmaEdit).toBe(300);
    expect(rights({ parentCreateUid: 5 }).karmaAccept).toBe(20);
    expect(rights({ parentCreateUid: 6 }).karmaAccept).toBe(500);
    expect(rights({ postCreateUid: 5 }).karmaClose).toBe(100);
    expect(rights({ postCreateUid: 6 }).karmaClose).toBe(500);
    expect(rights({ postCreateUid: 5 }).karmaUnlink).toBe(500);
    expect(rights({ postCreateUid: 6 }).karmaUnlink).toBe(1000);
  });

  test('the can flags follow karma', () => {
    expect(rights({ userKarma: 3 }).canAsk).toBe(true);
    expect(rights({ userKarma: 2 }).canAsk).toBe(false);
    expect(rights({ userKarma: 3 }).canAnswer).toBe(true);
    expect(rights({ userKarma: 100 }).canPost).toBe(true);
    expect(rights({ userKarma: 99 }).canPost).toBe(false);
    expect(rights({ userKarma: 500 }).canFlag).toBe(true);
    expect(rights({ userKarma: 1000 }).canModerate).toBe(true);
    expect(rights({ userKarma: 30 }).canUseFullEditor).toBe(true);
    expect(rights({ userKarma: 29 }).canUseFullEditor).toBe(false);
  });

  test('voting opens when the user voted the other way', () => {
    expect(rights({ userKarma: 0, userVote: -1 }).canUpvote).toBe(true);
    expect(rights({ userKarma: 0, userVote: 0 }).canUpvote).toBe(false);
    expect(rights({ userKarma: 0, userVote: 1 }).canDownvote).toBe(true);
    expect(rights({ userKarma: 0, userVote: 0 }).canDownvote).toBe(false);
    expect(rights({ userKarma: 5 }).canUpvote).toBe(true);
    expect(rights({ userKarma: 50 }).canDownvote).toBe(true);
  });

  test('an admin passes every gate', () => {
    const admin = rights({ isAdmin: true, userKarma: 0, postActive: false, postAuthorKarma: 0 });
    expect(admin.canAsk).toBe(true);
    expect(admin.canAnswer).toBe(true);
    expect(admin.canAccept).toBe(true);
    expect(admin.canEdit).toBe(true);
    expect(admin.canClose).toBe(true);
    expect(admin.canUnlink).toBe(true);
    expect(admin.canUpvote).toBe(true);
    expect(admin.canDownvote).toBe(true);
    expect(admin.canComment).toBe(true);
    expect(admin.canCommentConvert).toBe(true);
    expect(admin.canView).toBe(true);
    expect(admin.canDisplayBiography).toBe(true);
    expect(admin.canPost).toBe(true);
    expect(admin.canFlag).toBe(true);
    expect(admin.canModerate).toBe(true);
    expect(admin.canUseFullEditor).toBe(true);
  });

  test('can view hides inactive posts from other low-karma users', () => {
    // test_forum_controller.py:190-215: a low-karma author's active question is hidden.
    expect(rights({ postActive: true, postAuthorKarma: 0 }).canView).toBe(false);
    expect(rights({ postActive: true, postAuthorKarma: 1 }).canView).toBe(true);
    expect(rights({ postActive: true, postAuthorKarma: 0, postCreateUid: 5 }).canView).toBe(true);
    expect(rights({ postActive: false, postAuthorKarma: 10 }).canView).toBe(false);
    expect(rights({ postActive: false, postAuthorKarma: 10, userKarma: 500 }).canView).toBe(true);
  });

  test('the biography needs karma and a published author', () => {
    expect(
      rights({ postAuthorKarma: 750, postAuthorWebsitePublished: true }).canDisplayBiography,
    ).toBe(true);
    expect(
      rights({ postAuthorKarma: 749, postAuthorWebsitePublished: true }).canDisplayBiography,
    ).toBe(false);
    expect(
      rights({ postAuthorKarma: 750, postAuthorWebsitePublished: false }).canDisplayBiography,
    ).toBe(false);
  });
});

describe('answer checks (:368-410)', () => {
  test('a flagged question or a second answer in questions mode is refused', () => {
    expect(
      checkParentCanAcceptPost({
        parentState: 'flagged',
        mode: 'discussions',
        siblingCreateUids: [],
        postCreateUid: 5,
      }),
    ).toBe('Posting answer on a [Flagged] question is not possible.');
    expect(
      checkParentCanAcceptPost({
        parentState: 'active',
        mode: 'questions',
        siblingCreateUids: [5],
        postCreateUid: 5,
      }),
    ).toBe('You can post only one answer.');
    expect(
      checkParentCanAcceptPost({
        parentState: 'active',
        mode: 'questions',
        siblingCreateUids: [6],
        postCreateUid: 5,
      }),
    ).toBeNull();
    expect(
      checkParentCanAcceptPost({
        parentState: 'active',
        mode: 'discussions',
        siblingCreateUids: [5],
        postCreateUid: 5,
      }),
    ).toBeNull();
  });

  test('no answer on a closed or deleted question', () => {
    expect(checkAnswerParentState({ parentState: 'close', parentActive: true })).toBe(
      'Posting answer on a [Deleted] or [Closed] question is not possible.',
    );
    expect(checkAnswerParentState({ parentState: 'active', parentActive: false })).toBe(
      'Posting answer on a [Deleted] or [Closed] question is not possible.',
    );
    expect(checkAnswerParentState({ parentState: 'active', parentActive: true })).toBeNull();
  });

  test('karma access messages', () => {
    // test_forum_karma_access.py:124-169 (test_answer_question / test_ask_question).
    expect(
      postAccessKarmaError({
        isQuestion: true,
        canAsk: false,
        canAnswer: true,
        karmaAsk: 3,
        karmaAnswer: 3,
      }),
    ).toBe('3 karma required to create a new question.');
    expect(
      postAccessKarmaError({
        isQuestion: false,
        canAsk: true,
        canAnswer: false,
        karmaAsk: 3,
        karmaAnswer: 10,
      }),
    ).toBe('10 karma required to answer a question.');
    expect(
      postAccessKarmaError({
        isQuestion: true,
        canAsk: true,
        canAnswer: true,
        karmaAsk: 3,
        karmaAnswer: 3,
      }),
    ).toBeNull();
  });

  test('a question without post karma waits for validation', () => {
    expect(isPostPending(true, false)).toBe(true);
    expect(isPostPending(true, true)).toBe(false);
    expect(isPostPending(false, false)).toBe(false);
  });
});

describe('post write checks (:420-502)', () => {
  const writeBase: PostWriteValues = {
    writtenKeys: ['name'],
    tagIdsChanged: false,
    postState: 'active',
    canModerate: false,
    karmaModerate: 1000,
    canClose: false,
    karmaClose: 100,
    canFlag: false,
    karmaFlag: 500,
    canUnlink: false,
    karmaUnlink: 500,
    canAccept: false,
    karmaAccept: 20,
    karmaEditRetag: 75,
    userKarma: 0,
    canEdit: false,
    karmaEdit: 1,
  };

  test('the trusted keys depend on the written state', () => {
    expect(postWriteTrustedKeys({})).toEqual([
      'active',
      'is_correct',
      'tag_ids',
      'is_follower',
      'user_favourite',
    ]);
    expect(postWriteTrustedKeys({ state: 'close' })).toContain('closed_reason_id');
    expect(postWriteTrustedKeys({ state: 'flagged' })).toContain('flag_user_id');
    expect(postWriteTrustedKeys({ state: 'active' })).not.toContain('flag_user_id');
  });

  test('flagged posts need moderation karma', () => {
    expect(postWriteKarmaError({ ...writeBase, postState: 'flagged' })).toBe(
      '1000 karma required to update a flagged post.',
    );
    expect(
      postWriteKarmaError({
        ...writeBase,
        postState: 'flagged',
        canModerate: true,
        canEdit: true,
      }),
    ).toBeNull();
  });

  test('state writes check close or flag rights', () => {
    expect(postWriteKarmaError({ ...writeBase, state: 'close' })).toBe(
      '100 karma required to close or reopen a post.',
    );
    expect(postWriteKarmaError({ ...writeBase, state: 'flagged' })).toBe(
      '500 karma required to flag a post.',
    );
  });

  test('active, is_correct, retag and edit rights', () => {
    expect(postWriteKarmaError({ ...writeBase, active: false })).toBe(
      '500 karma required to delete or reactivate a post.',
    );
    expect(postWriteKarmaError({ ...writeBase, isCorrect: true })).toBe(
      '20 karma required to accept or refuse an answer.',
    );
    expect(postWriteKarmaError({ ...writeBase, tagIdsChanged: true })).toBe(
      '75 karma required to retag.',
    );
    expect(postWriteKarmaError(writeBase)).toBe('1 karma required to edit a post.');
    expect(postWriteKarmaError({ ...writeBase, canEdit: true })).toBeNull();
  });

  test('a trusted key does not need the generic edit right', () => {
    // test_forum_internals.py:139-155: a favourite can be set with karma 1.
    expect(
      postWriteKarmaError({
        ...writeBase,
        writtenKeys: ['user_favourite'],
        canUnlink: false,
        active: undefined,
      }),
    ).toBeNull();
  });

  test('unlink guard', () => {
    expect(postUnlinkKarmaError(false, 500)).toBe('500 karma required to unlink a post.');
    expect(postUnlinkKarmaError(true, 500)).toBeNull();
  });
});
