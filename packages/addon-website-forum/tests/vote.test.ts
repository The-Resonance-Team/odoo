import { describe, expect, test } from 'bun:test';

import {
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
} from '../karma';

// Odoo 20 source: odoo-old/addons/website_forum/models/forum_post_vote.py
// (pinned 67611077d3ee):35-126,
// odoo-old/addons/website_forum/models/forum_post.py:763-776 and
// odoo-old/addons/website_forum/controllers/website_forum.py:525-539
// Odoo tests: odoo-old/addons/website_forum/tests/test_forum_karma_access.py
// (test_vote, test_crud_rights, test_vote_crash).

describe('vote fields (forum_post_vote.py:12-33)', () => {
  test('the vote selection and default', () => {
    expect(VOTE_SELECTION.map((entry) => entry.value)).toEqual(['1', '-1', '0']);
    expect(VOTE_DEFAULTS.vote).toBe('1');
  });
});

describe('voteKarmaValue (_get_karma_value, forum_post_vote.py:35-52)', () => {
  test('the delta is the new karma value minus the old one', () => {
    expect(voteKarmaValue('0', '1', 5, -10)).toEqual({ karma: 5, reason: 'upvoted' });
    expect(voteKarmaValue('1', '0', 5, -10)).toEqual({ karma: -5, reason: 'no more upvoted' });
    expect(voteKarmaValue('0', '-1', 5, -10)).toEqual({ karma: -10, reason: 'downvoted' });
    expect(voteKarmaValue('-1', '0', 5, -10)).toEqual({ karma: 10, reason: 'no more downvoted' });
    expect(voteKarmaValue('1', '1', 5, -10)).toEqual({ karma: 0, reason: 'no changes' });
    expect(voteKarmaValue('-1', '1', 5, -10)).toEqual({ karma: 15, reason: 'upvoted' });
  });
});

describe('vote ownership (forum_post_vote.py:54-102)', () => {
  test('a non-admin cannot set the vote owner', () => {
    // test_forum_karma_access.py:40-120 (test_crud_rights): user_id is ignored.
    expect(normalizeVoteValues({ userId: 9, recipientId: 8, vote: '1' }, false)).toEqual({
      vote: '1',
    });
    expect(normalizeVoteValues({ userId: 9, vote: '1' }, true)).toEqual({ userId: 9, vote: '1' });
  });

  test('own posts and other users votes are refused', () => {
    const base = { isAdmin: false, userId: 5, postCreateUid: 6, voteUserId: 5 };
    expect(checkVoteGeneralRights(base)).toBeNull();
    expect(checkVoteGeneralRights({ ...base, postCreateUid: 5 })).toBe(
      'It is not allowed to vote for its own post.',
    );
    expect(checkVoteGeneralRights({ ...base, voteUserId: 7 })).toBe(
      "It is not allowed to modify someone else's vote.",
    );
    expect(checkVoteGeneralRights({ ...base, isAdmin: true, postCreateUid: 5 })).toBeNull();
  });

  test('karma gates upvotes and downvotes', () => {
    const base = {
      upvote: true,
      canUpvote: true,
      canDownvote: true,
      karmaUpvote: 5,
      karmaDownvote: 50,
    };
    expect(checkVoteKarmaRights(base)).toBeNull();
    expect(checkVoteKarmaRights({ ...base, canUpvote: false })).toBe('5 karma required to upvote.');
    expect(checkVoteKarmaRights({ ...base, upvote: false, canDownvote: false })).toBe(
      '50 karma required to downvote.',
    );
  });
});

describe('voteUpdateKarma (_vote_update_karma, forum_post_vote.py:111-126)', () => {
  test('answers use the answer karma, questions the question karma', () => {
    const base = {
      oldVote: '0' as const,
      newVote: '1' as const,
      questionUpKarma: 5,
      questionDownKarma: -10,
      answerUpKarma: 10,
      answerDownKarma: -20,
    };
    expect(voteUpdateKarma({ ...base, isAnswer: true })).toEqual({
      karma: 10,
      reason: 'upvoted',
      source: 'Answer upvoted',
    });
    expect(voteUpdateKarma({ ...base, isAnswer: false })).toEqual({
      karma: 5,
      reason: 'upvoted',
      source: 'Question upvoted',
    });
  });
});

describe('vote state machine (forum_post.py:763-776)', () => {
  test('voting walks 0 -> 1 -> 0 -> -1 -> 0', () => {
    // test_forum_karma_access.py:430-490 (test_vote).
    expect(nextVoteValue(null, true)).toBe('1');
    expect(nextVoteValue('1', true)).toBe('1');
    expect(nextVoteValue('1', false)).toBe('0');
    expect(nextVoteValue('0', false)).toBe('-1');
    expect(nextVoteValue('-1', false)).toBe('-1');
    expect(nextVoteValue('-1', true)).toBe('0');
    expect(nextVoteValue('0', true)).toBe('1');
  });

  test('the route returns the new vote and count', () => {
    expect(voteResult(4, '1')).toEqual({ voteCount: 4, userVote: '1' });
  });
});

describe('vote route arguments (controller :525-539)', () => {
  test('upvote unless already upvoted, downvote unless already downvoted', () => {
    expect(voteUpvoteArg(0)).toBe(true);
    expect(voteUpvoteArg(-1)).toBe(true);
    expect(voteUpvoteArg(1)).toBe(false);
    expect(voteDownvoteArg(0)).toBe(false);
    // Already downvoted: the route asks the vote method to cancel it.
    expect(voteDownvoteArg(-1)).toBe(true);
    expect(voteDownvoteArg(1)).toBe(false);
  });

  test('the author gets the own_post error', () => {
    expect(isOwnPost(5, 5)).toBe(true);
    expect(isOwnPost(5, 6)).toBe(false);
  });
});
