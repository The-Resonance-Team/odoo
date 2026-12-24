import { describe, expect, test } from 'bun:test';

import {
  FORUM_DEFAULTS,
  FORUM_DEFAULT_ORDER_SELECTION,
  FORUM_KARMA_DEFAULTS,
  FORUM_MODE_SELECTION,
  FORUM_PRIVACY_SELECTION,
  MOST_USED_TAGS_COUNT,
  canAccessSearchSupported,
  computeCanAccess,
  computeCanModerate,
  computeCountFlaggedPosts,
  computeCountPostsWaitingValidation,
  computeForumStatistics,
  computeHasPendingPost,
  computeLastPostId,
  computeTagMostUsedIds,
  computeTagUnusedIds,
  defaultWelcomeMessage,
  forumAnswersToToggle,
  forumBreadcrumbItems,
  forumWebsiteUrl,
  getTagsFirstChar,
  normalizeForumWriteValues,
  tagCreateKarmaError,
  tagWebsiteUrl,
  tagWriteCommands,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_forum/models/forum_forum.py (pinned
// 67611077d3ee)
// Odoo tests: odoo-old/addons/website_forum/tests/test_forum_internals.py

describe('forum fields and defaults (:62-142)', () => {
  test('selections and defaults match the model declaration', () => {
    expect(FORUM_MODE_SELECTION.map((entry) => entry.value)).toEqual(['questions', 'discussions']);
    expect(FORUM_PRIVACY_SELECTION.map((entry) => entry.value)).toEqual([
      'public',
      'connected',
      'private',
    ]);
    expect(FORUM_DEFAULT_ORDER_SELECTION.map((entry) => entry.value)).toEqual([
      'create_date desc',
      'last_activity_date desc',
      'vote_count desc',
      'relevancy desc',
      'child_count desc',
    ]);
    expect(FORUM_DEFAULTS).toMatchObject({
      sequence: 1,
      mode: 'questions',
      privacy: 'public',
      active: true,
      defaultOrder: 'last_activity_date desc',
      relevancyPostVote: 0.8,
      relevancyTimeDecay: 1.8,
      allowShare: true,
    });
    expect(FORUM_KARMA_DEFAULTS.karmaAsk).toBe(3);
    expect(FORUM_KARMA_DEFAULTS.karmaAnswer).toBe(3);
    expect(FORUM_KARMA_DEFAULTS.karmaModerate).toBe(1000);
    expect(FORUM_KARMA_DEFAULTS.karmaGenAnswerFlagged).toBe(-100);
    expect(MOST_USED_TAGS_COUNT).toBe(5);
  });

  test('the welcome message default interpolates the caller strings', () => {
    // _get_default_welcome_message (:30-57): translations are the caller's.
    const message = defaultWelcomeMessage({
      welcome: 'Welcome!',
      share: 'Share and discuss.',
      dismiss: 'Dismiss',
      signUp: 'Sign up',
    });
    expect(message).toContain('Welcome!');
    expect(message).toContain('Share and discuss.');
    expect(message).toContain('href="/web/login"');
    expect(message).toContain('js_close_intro');
    expect(message).toContain('Dismiss');
    expect(message).toContain('Sign up');
  });
});

describe('forum access (_compute_can_access, :168-188)', () => {
  const base = {
    isAdmin: false,
    isPublic: false,
    privacy: 'public' as const,
    authorizedGroupId: false as const,
    userGroupIds: [] as number[],
  };

  test('admins always access', () => {
    expect(computeCanAccess({ ...base, isAdmin: true, privacy: 'private' })).toBe(true);
  });

  test('public users only access public forums', () => {
    expect(computeCanAccess({ ...base, isPublic: true })).toBe(true);
    expect(computeCanAccess({ ...base, isPublic: true, privacy: 'connected' })).toBe(false);
    expect(computeCanAccess({ ...base, isPublic: true, privacy: 'private' })).toBe(false);
  });

  test('signed-in users access public and connected forums', () => {
    expect(computeCanAccess({ ...base, privacy: 'connected' })).toBe(true);
    expect(computeCanAccess({ ...base, privacy: 'private' })).toBe(false);
  });

  test('private forums need the authorized group', () => {
    expect(
      computeCanAccess({ ...base, privacy: 'private', authorizedGroupId: 7, userGroupIds: [7] }),
    ).toBe(true);
    expect(
      computeCanAccess({ ...base, privacy: 'private', authorizedGroupId: 7, userGroupIds: [8] }),
    ).toBe(false);
  });

  test('the search variant only supports ("=", true) (:190-204)', () => {
    expect(canAccessSearchSupported('=', true)).toBe(true);
    expect(canAccessSearchSupported('!=', true)).toBe(false);
    expect(canAccessSearchSupported('=', false)).toBe(false);
  });
});

describe('forum computes (:206-302)', () => {
  test('a pending root post by the user marks the forum', () => {
    // _compute_has_pending_post (:206-219).
    const posts = [
      { forumId: 1, createUid: 5, state: 'pending', parentId: false as const },
      { forumId: 2, createUid: 5, state: 'pending', parentId: 9 as const },
      { forumId: 3, createUid: 6, state: 'pending', parentId: false as const },
    ];
    expect(computeHasPendingPost(posts, 5)).toBe(true);
    expect(computeHasPendingPost(posts.slice(1), 5)).toBe(false);
  });

  test('moderation follows the karma threshold', () => {
    // _compute_can_moderate (:221-224); test_forum_karma_access sets KARMA moderate 1000.
    expect(computeCanModerate(1000, 1000)).toBe(true);
    expect(computeCanModerate(999, 1000)).toBe(false);
  });

  test('most used tags sort by posts, name then id and keep five', () => {
    // _compute_tag_most_used_ids (:226-246); test_forum_internals.py:111-124.
    const tags = [
      { id: 1, name: 'A', postsCount: 4 },
      { id: 2, name: 'B', postsCount: 8 },
      { id: 3, name: 'C', postsCount: 7 },
      { id: 4, name: 'D', postsCount: 6 },
      { id: 5, name: 'E', postsCount: 5 },
      { id: 6, name: 'F', postsCount: 0 },
      { id: 7, name: 'G', postsCount: 8 },
    ];
    expect(computeTagMostUsedIds(tags)).toEqual([2, 7, 3, 4, 5]);
    expect(computeTagMostUsedIds(tags, 2)).toEqual([2, 7]);
  });

  test('unused tags are the zero-post ones', () => {
    expect(
      computeTagUnusedIds([
        { id: 1, name: 'A', postsCount: 0 },
        { id: 2, name: 'B', postsCount: 2 },
      ]),
    ).toEqual([1]);
  });

  test('last post is the max active root post id', () => {
    // _compute_last_post_id (:258-266); test_forum_internals.py:96-110.
    expect(
      computeLastPostId([
        { id: 3, parentId: false, state: 'active' },
        { id: 9, parentId: false, state: 'active' },
        { id: 12, parentId: 9, state: 'active' },
        { id: 15, parentId: false, state: 'pending' },
      ]),
    ).toBe(9);
    expect(computeLastPostId([])).toBe(false);
  });

  test('forum statistics sum read_group rows', () => {
    // _compute_forum_statistics (:268-288): favourites count one per row with favourites.
    expect(
      computeForumStatistics([
        { count: 2, viewsSum: 10, childCountSum: 3, favouriteCountSum: 4 },
        { count: 1, viewsSum: 5, childCountSum: 1, favouriteCountSum: 0 },
      ]),
    ).toEqual({ totalPosts: 3, totalViews: 15, totalAnswers: 4, totalFavorites: 1 });
    expect(computeForumStatistics([])).toEqual({
      totalPosts: 0,
      totalViews: 0,
      totalAnswers: 0,
      totalFavorites: 0,
    });
  });

  test('queue counters filter by state', () => {
    const posts = [{ state: 'pending' }, { state: 'flagged' }, { state: 'pending' }];
    expect(computeCountPostsWaitingValidation(posts)).toBe(2);
    expect(computeCountFlaggedPosts(posts)).toBe(1);
  });
});

describe('forum write decisions (:318-337)', () => {
  test('public and connected forums clear the authorized group', () => {
    expect(normalizeForumWriteValues({ privacy: 'public', authorizedGroupId: 3 })).toEqual({
      privacy: 'public',
      authorizedGroupId: false,
    });
    expect(normalizeForumWriteValues({ privacy: 'connected' }).authorizedGroupId).toBe(false);
    expect(normalizeForumWriteValues({ privacy: 'private', authorizedGroupId: 3 })).toEqual({
      privacy: 'private',
      authorizedGroupId: 3,
    });
  });

  test('reactivating keeps offensive posts and answers of offensive questions archived', () => {
    // test_forum_post.py:106-145 (test_validate_flagged_post_with_offensive_answer).
    const answers = [
      { id: 1, state: 'active', parentState: 'active' as const },
      { id: 2, state: 'offensive', parentState: 'active' as const },
      { id: 3, state: 'active', parentState: 'offensive' as const },
    ];
    expect(forumAnswersToToggle(answers, true)).toEqual([1]);
    expect(forumAnswersToToggle(answers, false)).toEqual([1, 2, 3]);
  });
});

describe('tags (:348-379)', () => {
  test('existing tags are kept by id and new tags are created with enough karma', () => {
    // test_forum_internals.py:158-179 (test_tag_creation_multi_forum): one Food tag per forum.
    const values = {
      forumId: 1,
      existingTags: [{ id: 11, name: 'Food' }],
      userKarma: 30,
      karmaTagCreate: 30,
    };
    expect(tagWriteCommands('_Food', values)).toEqual([{ op: 'set', ids: [11] }]);
    expect(tagWriteCommands('_Food', { ...values, existingTags: [] })).toEqual([
      { op: 'set', ids: [] },
      { op: 'create', values: { name: 'Food', forumId: 1 } },
    ]);
    expect(tagWriteCommands('_Food, 4, _New ,', { ...values, existingTags: [] })).toEqual([
      { op: 'set', ids: [4] },
      { op: 'create', values: { name: 'Food', forumId: 1 } },
      { op: 'create', values: { name: 'New', forumId: 1 } },
    ]);
  });

  test('no creation below the karma threshold or for a missing user', () => {
    const values = {
      forumId: 1,
      existingTags: [],
      userKarma: 29,
      karmaTagCreate: 30,
    };
    expect(tagWriteCommands('_Food', values)).toEqual([{ op: 'set', ids: [] }]);
    expect(tagWriteCommands('_Food', { ...values, userKarma: 30, userExists: false })).toEqual([
      { op: 'set', ids: [] },
    ]);
  });

  test('tag urls and creation karma (forum_tag.py:74-86)', () => {
    expect(tagWebsiteUrl('help-1', 'food-3')).toBe('/forum/help-1/tag/food-3/questions');
    expect(tagCreateKarmaError(false, 29, 30)).toBe('30 karma required to create a new Tag.');
    expect(tagCreateKarmaError(false, 30, 30)).toBeNull();
    expect(tagCreateKarmaError(true, 0, 30)).toBeNull();
  });

  test('first characters are unique, upper-case and sorted', () => {
    expect(getTagsFirstChar(['beta', 'alpha', 'Alpine', '', '42'])).toEqual(['4', 'A', 'B']);
  });
});

describe('urls and breadcrumbs (:145-156)', () => {
  test('only records with an id get a forum url', () => {
    expect(forumWebsiteUrl(true, 'help-1')).toBe('/forum/help-1');
    expect(forumWebsiteUrl(false, 'help-1')).toBe(false);
  });

  test('breadcrumbs add the forums entry and the forum on detail pages', () => {
    expect(forumBreadcrumbItems([], false, 'Help', '/forum/help-1')).toEqual([
      ['Forums', '/forum'],
    ]);
    expect(forumBreadcrumbItems([['Home', '/']], true, 'Help', '/forum/help-1', 'Forums')).toEqual([
      ['Home', '/'],
      ['Forums', '/forum'],
      ['Help', '/forum/help-1'],
    ]);
  });
});
