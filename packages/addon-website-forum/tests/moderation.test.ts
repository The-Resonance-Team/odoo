import { describe, expect, test } from 'bun:test';

import {
  REASON_TYPE_DEFAULT,
  REASON_TYPE_SELECTION,
  closeAllowed,
  closeKarmaDelta,
  closeWriteValues,
  filterSpamPosts,
  flagKarmaError,
  flagOutcome,
  flagWriteValues,
  markOffensiveKarmaError,
  markOffensivePlan,
  moderationQueueUrl,
  refuseKarmaError,
  refuseWriteValues,
  reopenAllowed,
  reopenKarmaDelta,
  validateKarmaError,
  validatePlan,
} from '../moderation';

// Odoo 20 source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee):632-761 and controllers/website_forum.py:616-630
// Odoo tests: odoo-old/addons/website_forum/tests/test_forum_karma_access.py
// (test_flag_a_post, test_mark_a_post_as_offensive, test_refuse_a_post,
// test_validate_a_post, test_close_post_*).

describe('post reason fields (forum_post_reason.py:9-14)', () => {
  test('the reason type selection and default', () => {
    expect(REASON_TYPE_SELECTION.map((entry) => entry.value)).toEqual(['basic', 'offensive']);
    expect(REASON_TYPE_DEFAULT).toBe('basic');
  });
});

describe('reopen (:632-651)', () => {
  test('only closed root posts with close rights', () => {
    expect(reopenAllowed([{ parentId: false, state: 'close', canClose: true }])).toBe(true);
    expect(reopenAllowed([{ parentId: 1, state: 'close', canClose: true }])).toBe(false);
    expect(reopenAllowed([{ parentId: false, state: 'active', canClose: true }])).toBe(false);
    expect(reopenAllowed([{ parentId: false, state: 'close', canClose: false }])).toBe(false);
  });

  test('spam and offensive reopen give karma back, first spam posts ten times', () => {
    expect(
      reopenKarmaDelta({ reasonKind: 'other', karmaGenAnswerFlagged: -100, countPost: 1 }),
    ).toBe(0);
    expect(
      reopenKarmaDelta({ reasonKind: 'offensive', karmaGenAnswerFlagged: -100, countPost: 1 }),
    ).toBe(100);
    expect(
      reopenKarmaDelta({ reasonKind: 'spam', karmaGenAnswerFlagged: -100, countPost: 2 }),
    ).toBe(100);
    expect(
      reopenKarmaDelta({ reasonKind: 'spam', karmaGenAnswerFlagged: -100, countPost: 1 }),
    ).toBe(1000);
  });
});

describe('close (:653-682)', () => {
  test('only root posts close', () => {
    expect(closeAllowed([{ parentId: false }])).toBe(true);
    expect(closeAllowed([{ parentId: false }, { parentId: 3 }])).toBe(false);
  });

  test('spam and offensive close remove karma, first spam posts ten times', () => {
    expect(
      closeKarmaDelta({ reasonKind: 'other', karmaGenAnswerFlagged: -100, countPost: 1 }),
    ).toBe(0);
    expect(
      closeKarmaDelta({ reasonKind: 'offensive', karmaGenAnswerFlagged: -100, countPost: 1 }),
    ).toBe(-100);
    expect(closeKarmaDelta({ reasonKind: 'spam', karmaGenAnswerFlagged: -100, countPost: 1 })).toBe(
      -1000,
    );
  });

  test('the write values carry the reason and the formatted date', () => {
    expect(closeWriteValues({ reasonId: 8, userId: 5, closedDate: '2024-01-01 10:00:00' })).toEqual(
      {
        state: 'close',
        closedUid: 5,
        closedDate: '2024-01-01 10:00:00',
        closedReasonId: 8,
      },
    );
  });
});

describe('validate (:684-701)', () => {
  test('moderation karma is required', () => {
    expect(validateKarmaError(false, 1000)).toBe('1000 karma required to validate a post.');
    expect(validateKarmaError(true, 1000)).toBeNull();
  });

  test('a pending question gets its creation karma, then becomes active', () => {
    // test_forum_karma_access.py:370-400 (test_validate_a_post).
    expect(validatePlan({ state: 'pending', karmaGenQuestionNew: 2, moderatorId: 5 })).toEqual({
      karmaDelta: 2,
      writeValues: { state: 'active', active: true, moderatorId: 5 },
    });
    expect(validatePlan({ state: 'flagged', karmaGenQuestionNew: 2, moderatorId: 5 })).toEqual({
      karmaDelta: 0,
      writeValues: { state: 'active', active: true, moderatorId: 5 },
    });
  });
});

describe('refuse (:703-708)', () => {
  test('moderation karma is required and the moderator is recorded', () => {
    expect(refuseKarmaError(false, 1000)).toBe('1000 karma required to refuse a post.');
    expect(refuseKarmaError(true, 1000)).toBeNull();
    expect(refuseWriteValues(5)).toEqual({ moderatorId: 5 });
  });
});

describe('flag (:710-731)', () => {
  test('flag karma is required', () => {
    expect(flagKarmaError(false, 500)).toBe('500 karma required to flag a post.');
    expect(flagKarmaError(true, 500)).toBeNull();
  });

  test('the outcome depends on the state and the moderator status', () => {
    // test_forum_karma_access.py:315-340 (test_flag_a_post).
    expect(flagOutcome('flagged', false)).toBe('post_already_flagged');
    expect(flagOutcome('active', true)).toBe('post_flagged_moderator');
    expect(flagOutcome('active', false)).toBe('post_flagged_non_moderator');
    expect(flagOutcome('pending', false)).toBe('post_non_flaggable');
  });

  test('only a successful flag writes the state and the user', () => {
    expect(flagWriteValues('post_flagged_moderator', 5)).toEqual({
      state: 'flagged',
      flagUserId: 5,
    });
    expect(flagWriteValues('post_flagged_non_moderator', 5)).toEqual({
      state: 'flagged',
      flagUserId: 5,
    });
    expect(flagWriteValues('post_already_flagged', 5)).toBeNull();
    expect(flagWriteValues('post_non_flaggable', 5)).toBeNull();
  });
});

describe('mark as offensive (:733-761)', () => {
  test('moderation karma is required', () => {
    expect(markOffensiveKarmaError(false, 1000)).toBe(
      '1000 karma required to mark a post as offensive.',
    );
    expect(markOffensiveKarmaError(true, 1000)).toBeNull();
  });

  test('the plan removes author karma and archives the post', () => {
    // test_forum_karma_access.py:342-368 (test_mark_a_post_as_offensive).
    expect(
      markOffensivePlan({
        reasonId: 12,
        moderatorId: 5,
        closedDate: '2024-01-01 10:00:00',
        karmaGenAnswerFlagged: -45,
      }),
    ).toEqual({
      karmaDelta: -45,
      writeValues: {
        state: 'offensive',
        moderatorId: 5,
        closedDate: '2024-01-01 10:00:00',
        closedReasonId: 12,
        active: false,
      },
    });
  });

  test('batch spam filters on the selected key', () => {
    const posts = [
      { id: 1, createUid: 5, authorCountryId: 10 as const },
      { id: 2, createUid: 6, authorCountryId: false as const },
      { id: 3, createUid: 5, authorCountryId: 11 as const },
    ];
    expect(filterSpamPosts(posts, 'create_uid', [5]).map((post) => post.id)).toEqual([1, 3]);
    expect(filterSpamPosts(posts, 'country_id', [11]).map((post) => post.id)).toEqual([3]);
    expect(filterSpamPosts(posts, 'post_id', [2]).map((post) => post.id)).toEqual([2]);
    expect(filterSpamPosts(posts, 'unknown', [1])).toEqual([]);
  });
});

describe('moderation queue url (controller :616-630)', () => {
  test('each state opens its queue', () => {
    expect(moderationQueueUrl('flagged', 'help-1')).toBe('/forum/help-1/flagged_queue');
    expect(moderationQueueUrl('offensive', 'help-1')).toBe('/forum/help-1/offensive_posts');
    expect(moderationQueueUrl('close', 'help-1')).toBe('/forum/help-1/closed_posts');
    expect(moderationQueueUrl('pending', 'help-1')).toBe('/forum/help-1/validation_queue');
    expect(moderationQueueUrl('active', 'help-1')).toBe('/forum/help-1/validation_queue');
  });
});
