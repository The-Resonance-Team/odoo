import { describe, expect, test } from 'bun:test';

import {
  addForumFormPath,
  answerToEdit,
  followedRecordIds,
  forumIndexRedirect,
  hasPendingPostRedirect,
  legacyProfileRedirect,
  oldQuestionRedirect,
  openPartnerRedirect,
  postCommentRedirect,
  postCreateRedirect,
  postDeleteRedirect,
  postEditTagsJson,
  postSaveTitleError,
  questionAnswerRedirect,
  questionSorting,
  questionsUrlArgs,
  sitemapForumEntry,
  sitemapLoc,
  subscriptionTargetIsFollower,
  toggleCorrect,
  toggleFavouritePlan,
  trackIncrementsViews,
} from '../controllers';

// Odoo 20 source: odoo-old/addons/website_forum/controllers (pinned
// 67611077d3ee): website_forum.py, legacy.py:11-12, website.py:8-15,
// website_mail.py:7-39.
// Odoo tests: test_forum_controller.py, test_sitemap.py.

describe('sitemap and index routes (:68-97, :292-308)', () => {
  test('a single forum redirects the index', () => {
    expect(forumIndexRedirect(1, 'help-1')).toBe('/forum/help-1');
    expect(forumIndexRedirect(2, 'help-1')).toBeNull();
  });

  test('the /forum sitemap entry needs several forums and a matching query', () => {
    expect(sitemapForumEntry(2, '')).toBe(true);
    expect(sitemapForumEntry(2, '/forum')).toBe(true);
    expect(sitemapForumEntry(2, 'forum')).toBe(true);
    expect(sitemapForumEntry(2, '/other')).toBe(false);
    expect(sitemapForumEntry(1, '')).toBe(false);
  });

  test('sitemap locations keep entries matching the query', () => {
    expect(sitemapLoc('/forum/help-1', '')).toBe('/forum/help-1');
    expect(sitemapLoc('/forum/help-1', 'HELP')).toBe('/forum/help-1');
    expect(sitemapLoc('/forum/help-1', 'other')).toBeNull();
  });

  test('the legacy question url redirects', () => {
    expect(oldQuestionRedirect('help-1', 'q-2')).toBe('/forum/help-1/q-2');
  });
});

describe('question routes (:120-155, :326-348)', () => {
  test('the requested sorting wins, then the forum default, then last activity', () => {
    expect(questionSorting({ sorting: 'vote_count desc', forumDefaultOrder: 'name' })).toBe(
      'vote_count desc',
    );
    expect(questionSorting({ sorting: null, forumDefaultOrder: 'name' })).toBe('name');
    expect(questionSorting({})).toBe('last_activity_date desc');
  });

  test('the pager args keep only truthy filters', () => {
    expect(questionsUrlArgs({ sorting: 'name', filters: 'all', search: '', my: 'mine' })).toEqual({
      sorting: 'name',
      filters: 'all',
      my: 'mine',
    });
  });

  test('an answer url redirects to the question anchor', () => {
    expect(questionAnswerRedirect('help-1', 'q-2', 8)).toBe('/forum/help-1/q-2#answer-8');
  });

  test('the first answer of the user is edited', () => {
    const answers = [
      { id: 1, createUid: 6 },
      { id: 2, createUid: 5 },
    ];
    expect(answerToEdit(answers, 5)).toEqual({ id: 2, createUid: 5 });
    expect(answerToEdit(answers, 9)).toBeNull();
  });
});

describe('post routes (:423-523)', () => {
  test('the redirect keeps the parent slug for answers', () => {
    expect(postCreateRedirect({ forumSlug: 'f', parentSlug: 'q-2', newQuestionId: 9 })).toBe(
      '/forum/f/q-2',
    );
    expect(postCreateRedirect({ forumSlug: 'f', newQuestionId: 9 })).toBe('/forum/f/9');
  });

  test('a pending post sends the user to the ask page', () => {
    expect(hasPendingPostRedirect(true, 'f')).toBe('/forum/f/ask');
    expect(hasPendingPostRedirect(false, 'f')).toBeNull();
  });

  test('comments redirect to their question', () => {
    expect(postCommentRedirect({ forumSlug: 'f', questionSlug: 'q-2' })).toBe('/forum/f/q-2');
  });

  test('accepting an answer toggles it and clears its siblings', () => {
    const base = {
      parentId: 3,
      postId: 4,
      userId: 5,
      postCreateUid: 6,
      isCorrect: false,
      siblingIds: [7, 8],
    };
    expect(toggleCorrect(base)).toEqual({
      kind: 'toggled',
      isCorrect: true,
      siblingIdsToClear: [7, 8],
    });
    expect(toggleCorrect({ ...base, isCorrect: true }).kind).toBe('toggled');
    expect(toggleCorrect({ ...base, parentId: false })).toEqual({ kind: 'redirect', url: '/' });
    expect(toggleCorrect({ ...base, postCreateUid: 5 })).toEqual({
      kind: 'error',
      error: 'own_post',
    });
  });

  test('delete redirects to the question when there is one', () => {
    expect(postDeleteRedirect({ forumSlug: 'f', questionSlug: 'q-2' })).toBe('/forum/f/q-2');
    expect(postDeleteRedirect({ forumSlug: 'f', questionSlug: null })).toBe('/forum/f');
  });

  test('toggling a favourite follows the question only when favouriting', () => {
    expect(toggleFavouritePlan(false)).toEqual({ favourite: true, follow: true });
    expect(toggleFavouritePlan(true)).toEqual({ favourite: false, follow: false });
  });

  test('the add forum form path encodes the id', () => {
    expect(addForumFormPath(5)).toBe('/forum/5');
  });

  test('the edit tags json is an id/name list', () => {
    expect(postEditTagsJson([{ id: 1, name: 'Tag' }])).toBe('[{"id":1,"name":"Tag"}]');
  });

  test('a blank title is refused, an absent one is not checked', () => {
    expect(postSaveTitleError(undefined)).toBeNull();
    expect(postSaveTitleError('  ')).toBe('Title should not be empty.');
    expect(postSaveTitleError('Title')).toBeNull();
  });
});

describe('partner, legacy and website integrations', () => {
  test('a partner opens its first user', () => {
    expect(openPartnerRedirect({ forumSlug: 'f', partnerId: 3, userId: 5 })).toBe(
      '/forum/f/user/5',
    );
    expect(openPartnerRedirect({ forumSlug: 'f', partnerId: 3, userId: false })).toBe('/forum/f');
    expect(openPartnerRedirect({ forumSlug: 'f', partnerId: 0, userId: 5 })).toBe('/forum/f');
  });

  test('the legacy profile url', () => {
    expect(legacyProfileRedirect(5)).toBe('/profile/user/5');
  });

  test('tracking a forum post increments the views', () => {
    expect(trackIncrementsViews('forum.post')).toBe(true);
    expect(trackIncrementsViews('forum.tag')).toBe(false);
  });

  test('forum records subscribe through is_follower', () => {
    expect(subscriptionTargetIsFollower('forum.post')).toBe(true);
    expect(subscriptionTargetIsFollower('forum.tag')).toBe(true);
    expect(subscriptionTargetIsFollower('mail.message')).toBe(false);
  });

  test('followed record ids filter on the partner', () => {
    expect(
      followedRecordIds(
        [
          { id: 1, followerIds: [3, 4] },
          { id: 2, followerIds: [4] },
          { id: 3, followerIds: [] },
        ],
        3,
      ),
    ).toEqual([1]);
  });
});
