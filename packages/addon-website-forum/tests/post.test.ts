import { describe, expect, test } from 'bun:test';

import {
  POST_STATE_SELECTION,
  computeChildCount,
  computeFavoriteCount,
  computeHasValidatedAnswer,
  computeIsFollower,
  computePlainContent,
  computePostWebsiteUrl,
  computeRelevancy,
  computeSelfReply,
  computeUidHasAnswered,
  computeUserFavourite,
  computeUserVote,
  computeVoteCount,
  defaultWebsiteMeta,
  forumPostBreadcrumbItems,
  getCurrentPartner,
  hasParentCycle,
  inverseFollowerIds,
  inverseUserFavourite,
  isCanViewSearch,
  isUserFavouriteSearch,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_forum/models/forum_post.py (pinned
// 67611077d3ee):203-295, :330-333, :355-366, :827-836
// Odoo tests: odoo-old/addons/website_forum/tests/test_forum_internals.py

describe('forum.post computes', () => {
  test('state selection lists the five states', () => {
    expect(POST_STATE_SELECTION.map((entry) => entry.value)).toEqual([
      'active',
      'pending',
      'close',
      'offensive',
      'flagged',
    ]);
  });

  test('an inactive user works as the public partner (:203-209)', () => {
    expect(getCurrentPartner({ userActive: true, partnerId: 5, publicPartnerId: 9 })).toBe(5);
    expect(getCurrentPartner({ userActive: false, partnerId: 5, publicPartnerId: 9 })).toBe(9);
    expect(getCurrentPartner({ userActive: false, partnerId: 5, publicPartnerId: false })).toBe(
      false,
    );
  });

  test('a parent chain back to the post is a cycle (:211-214)', () => {
    const parents = new Map<number, number | false>([
      [2, 3],
      [3, 1],
      [4, false],
    ]);
    const parentOf = (id: number) => parents.get(id) ?? false;
    expect(hasParentCycle(1, 2, parentOf)).toBe(true);
    expect(hasParentCycle(1, 3, parentOf)).toBe(true);
    expect(hasParentCycle(1, 4, parentOf)).toBe(false);
    expect(hasParentCycle(1, false, parentOf)).toBe(false);
  });

  test('plain content is plain text capped at 500 chars (:216-219)', () => {
    const toPlainText = (html: string) => html.replace(/<[^>]*>/g, '');
    expect(computePlainContent('<p>Hello</p>', toPlainText)).toBe('Hello');
    expect(computePlainContent(false, toPlainText)).toBe(false);
    expect(computePlainContent('x'.repeat(600), toPlainText)).toHaveLength(500);
  });

  test('post urls anchor answers (:221-226)', () => {
    expect(
      computePostWebsiteUrl({ id: 7, parentId: false, forumSlug: 'help-1', postSlug: 'q-7' }),
    ).toBe('/forum/help-1/q-7');
    expect(
      computePostWebsiteUrl({ id: 9, parentId: 7, forumSlug: 'help-1', postSlug: 'a-9' }),
    ).toBe('/forum/help-1/a-9#answer_9');
    expect(
      computePostWebsiteUrl({ id: false, parentId: false, forumSlug: 'help-1', postSlug: 'q-7' }),
    ).toBe(false);
  });

  test('relevancy follows the Odoo formula (:228-235)', () => {
    const today = new Date('2024-01-11T00:00:00Z');
    const createDate = new Date('2024-01-01T00:00:00Z');
    const base = { createDate, today, relevancyPostVote: 0.8, relevancyTimeDecay: 1.8 };
    // 10 days: |5 - 1|^0.8 / 12^1.8
    expect(computeRelevancy({ ...base, voteCount: 5 })).toBeCloseTo(0.03462, 4);
    // No vote: sign +, |0 - 1|^0.8 = 1.
    expect(computeRelevancy({ ...base, voteCount: 0 })).toBeCloseTo(0.01142, 4);
    // Negative votes flip the sign.
    expect(computeRelevancy({ ...base, voteCount: -3 })).toBeCloseTo(-0.03462, 4);
    // timedelta.days floors: 10.5 days still counts as 10.
    expect(
      computeRelevancy({ ...base, today: new Date('2024-01-11T12:00:00Z'), voteCount: 5 }),
    ).toBeCloseTo(computeRelevancy({ ...base, voteCount: 5 }), 10);
    expect(computeRelevancy({ ...base, createDate: false, voteCount: 5 })).toBe(0);
  });

  test('user vote maps the vote rows and defaults to 0 (:237-242)', () => {
    const votes = [
      { vote: '1', postId: 1 },
      { vote: '-1', postId: 2 },
      { vote: '0', postId: 3 },
    ];
    expect(computeUserVote(votes, 1)).toBe(1);
    expect(computeUserVote(votes, 2)).toBe(-1);
    expect(computeUserVote(votes, 3)).toBe(0);
    expect(computeUserVote(votes, 4)).toBe(0);
  });

  test('vote count sums count times vote (:244-252)', () => {
    const rows = [
      { postId: 1, vote: '1', count: 3 },
      { postId: 1, vote: '-1', count: 1 },
      { postId: 2, vote: '-1', count: 2 },
    ];
    expect(computeVoteCount(rows, 1)).toBe(2);
    expect(computeVoteCount(rows, 2)).toBe(-2);
    expect(computeVoteCount(rows, 3)).toBe(0);
  });

  test('favourite computes (:254-275)', () => {
    expect(computeUserFavourite(5, [4, 5])).toBe(true);
    expect(computeUserFavourite(5, [4])).toBe(false);
    expect(computeFavoriteCount([4, 5])).toBe(2);
    expect(isUserFavouriteSearch('in', [true])).toBe(true);
    expect(isUserFavouriteSearch('in', [false])).toBe(false);
    expect(isUserFavouriteSearch('=', true)).toBe(false);
    expect(isUserFavouriteSearch('in', [true, false])).toBe(false);
  });

  test('follower and favourite inverses (:187-201, :258-263)', () => {
    expect(computeIsFollower([3, 4], 3)).toBe(true);
    expect(computeIsFollower([3], 4)).toBe(false);
    expect(inverseFollowerIds([3], 4, true)).toEqual([3, 4]);
    expect(inverseFollowerIds([3, 4], 4, true)).toEqual([3, 4]);
    expect(inverseFollowerIds([3, 4], 4, false)).toEqual([3]);
    expect(inverseUserFavourite([3], 4, true)).toEqual([3, 4]);
    expect(inverseUserFavourite([3, 4], 4, false)).toEqual([3]);
  });

  test('self reply, children, answered and validated (:277-295)', () => {
    expect(computeSelfReply(5, 5)).toBe(true);
    expect(computeSelfReply(5, 6)).toBe(false);
    expect(computeChildCount([1, 2, 3])).toBe(3);
    expect(computeUidHasAnswered(5, [3, 5])).toBe(true);
    expect(computeUidHasAnswered(5, [3])).toBe(false);
    expect(computeHasValidatedAnswer([false, true])).toBe(true);
    expect(computeHasValidatedAnswer([])).toBe(false);
    expect(isCanViewSearch('in', [true])).toBe(true);
    expect(isCanViewSearch('in', [true, false])).toBe(false);
  });

  test('website meta overrides (:355-366)', () => {
    expect(
      defaultWebsiteMeta({ name: 'Title', plainContent: 'Plain', imageUrl: '/img/1' }),
    ).toEqual({
      defaultOpengraph: {
        'og:title': 'Title',
        'og:description': 'Plain',
        'og:image': '/img/1',
      },
      defaultTwitter: { 'twitter:card': 'summary' },
      defaultMetaDescription: 'Plain',
    });
  });

  test('post breadcrumbs add the forum and the post on detail pages (:827-836)', () => {
    expect(
      forumPostBreadcrumbItems([], true, 'Help', 'help-1', 'Question', '/forum/help-1/q-1'),
    ).toEqual([
      ['Forums', '/forum'],
      ['Help', '/forum/help-1'],
      ['Question', '/forum/help-1/q-1'],
    ]);
    expect(forumPostBreadcrumbItems([], false, 'Help', 'help-1', 'Question', 'url')).toEqual([
      ['Forums', '/forum'],
      ['Help', '/forum/help-1'],
    ]);
  });
});
