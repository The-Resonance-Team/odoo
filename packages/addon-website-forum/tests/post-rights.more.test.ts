import { describe, expect, test } from 'bun:test';

import { postUnlinkKarmaError, postWriteKarmaError, postWriteTrustedKeys } from '../karma';
import type { ForumKarmaValues, PostWriteValues } from '../karma';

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
