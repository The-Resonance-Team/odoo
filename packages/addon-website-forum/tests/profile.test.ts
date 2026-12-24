import { describe, expect, test } from 'bun:test';

import {
  activitiesActiveTab,
  activitySearchMatches,
  isMyOtherForum,
  postDisplayLimit,
  profileVoteCounts,
  recentActivity,
} from '../profile';
import type { ActivityLabels } from '../profile';

// Odoo 20 source: odoo-old/addons/website_forum/controllers/website_forum.py
// (pinned 67611077d3ee):28-51 and :702-834
// Odoo tests: test_forum_controller.py:60-120
// (test_prepare_user_values_my_other_forum).

describe('post display limit (:720-727)', () => {
  test('low karma users see twenty posts, moderators all', () => {
    expect(postDisplayLimit(999, 1000)).toBe(20);
    expect(postDisplayLimit(1000, 1000)).toBeNull();
    expect(postDisplayLimit(0, 1000, 5)).toBe(5);
  });
});

describe('vote counts (:765-775)', () => {
  test('the last grouped row per vote wins', () => {
    expect(
      profileVoteCounts([
        { vote: '1', count: 3 },
        { vote: '-1', count: 1 },
        { vote: '0', count: 5 },
      ]),
    ).toEqual({ upVotes: 3, downVotes: 1 });
    expect(
      profileVoteCounts([
        { vote: '1', count: 2 },
        { vote: '1', count: 4 },
      ]),
    ).toEqual({ upVotes: 4, downVotes: 0 });
    expect(profileVoteCounts([])).toEqual({ upVotes: 0, downVotes: 0 });
  });
});

describe('recent activity (:778-795)', () => {
  const labels: ActivityLabels = {
    newQuestion: 'New Question',
    newAnswer: 'New Answer',
    questionEdited: 'Question Edited',
    answerEdited: 'Answer Edited',
  };

  test('creation and edit entries are sorted newest first, then by post id', () => {
    const posts = [
      {
        id: 1,
        parentId: false as const,
        createDate: new Date('2024-01-01T00:00:00Z'),
        writeDateContent: false as const,
      },
      {
        id: 2,
        parentId: 1 as const,
        createDate: new Date('2024-01-02T00:00:00Z'),
        writeDateContent: new Date('2024-01-03T00:00:00Z'),
      },
      {
        id: 3,
        parentId: false as const,
        createDate: new Date('2024-01-02T00:00:00Z'),
        writeDateContent: new Date('2024-01-03T00:00:00Z'),
      },
    ];
    expect(recentActivity(posts, labels).map((entry) => [entry.label, entry.postId])).toEqual([
      ['Question Edited', 3],
      ['Answer Edited', 2],
      ['New Question', 3],
      ['New Answer', 2],
      ['New Question', 1],
    ]);
  });
});

describe('active activities tab (:797-805)', () => {
  test('a search selects its tab, else the profile owner sees activity', () => {
    expect(
      activitiesActiveTab({ searchQuestion: 'q', searchAnswer: null, isOwnProfile: true }),
    ).toBe('question');
    expect(
      activitiesActiveTab({ searchQuestion: null, searchAnswer: 'a', isOwnProfile: true }),
    ).toBe('answer');
    expect(
      activitiesActiveTab({ searchQuestion: null, searchAnswer: null, isOwnProfile: true }),
    ).toBe('activity');
    expect(
      activitiesActiveTab({ searchQuestion: null, searchAnswer: null, isOwnProfile: false }),
    ).toBe('question');
  });
});

describe('activity search matching', () => {
  test('ilike on the name or the plain content', () => {
    expect(activitySearchMatches({ name: 'Hello World', plainContent: false }, 'hello')).toBe(true);
    expect(activitySearchMatches({ name: 'Hello', plainContent: 'World' }, 'world')).toBe(true);
    expect(activitySearchMatches({ name: 'Hello', plainContent: false }, 'world')).toBe(false);
  });
});

describe('my other forums (controller :28-51)', () => {
  const base = {
    forumId: 2,
    currentForumId: 1 as number | true,
    websiteMatches: true,
    posts: [{ createUid: 5, favouriteUserIds: [] as number[] }],
    userId: 5,
  };

  test('another forum of the website with a post by the user', () => {
    // test_forum_controller.py:60-120: favourited or created posts select the forum.
    expect(isMyOtherForum(base)).toBe(true);
    expect(
      isMyOtherForum({
        ...base,
        posts: [{ createUid: 6, favouriteUserIds: [5] }],
      }),
    ).toBe(true);
  });

  test('the current forum, the all-forums context and other websites are excluded', () => {
    expect(isMyOtherForum({ ...base, forumId: 1 })).toBe(false);
    expect(isMyOtherForum({ ...base, currentForumId: true })).toBe(false);
    expect(isMyOtherForum({ ...base, websiteMatches: false })).toBe(false);
    expect(isMyOtherForum({ ...base, posts: [] })).toBe(false);
    expect(isMyOtherForum({ ...base, posts: [{ createUid: 6, favouriteUserIds: [7] }] })).toBe(
      false,
    );
  });
});
