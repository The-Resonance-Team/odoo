import { describe, expect, test } from 'bun:test';

import {
  channelBackgroundImageUrl,
  channelSlidesStatistics,
  channelUserStatistics,
  membersCounts,
  partitionChannelSlides,
  partnerHasNewContent,
  prerequisiteUserHasCompleted,
} from '../index';

// Odoo 20 source: website_slides/models/slide_channel.py:263-278,326-331,
// 333-354,369-379,411-432,464-476. Odoo cases:
// website_slides/tests/test_statistics.py (channel statistics, new content).

describe('membersCounts (:263-278)', () => {
  test('engaged is joined plus ongoing, invited is counted apart', () => {
    expect(membersCounts({ invited: 2, joined: 3, ongoing: 1, completed: 4 })).toEqual({
      membersInvitedCount: 2,
      membersEngagedCount: 4,
      membersCompletedCount: 4,
      membersAllCount: 10,
      membersCount: 8,
    });
  });

  test('missing statuses are zero', () => {
    expect(membersCounts({})).toEqual({
      membersInvitedCount: 0,
      membersEngagedCount: 0,
      membersCompletedCount: 0,
      membersAllCount: 0,
      membersCount: 0,
    });
  });
});

describe('channelSlidesStatistics (:333-354)', () => {
  test('only active, published, non-category slides count', () => {
    const row = {
      slideCategory: 'document',
      isPublished: true,
      isCategory: false,
      active: true,
      likes: 0,
      dislikes: 0,
      totalViews: 0,
      completionTime: 0,
    };
    expect(
      channelSlidesStatistics([
        { ...row, likes: 3, dislikes: 1, totalViews: 10, completionTime: 1.5 },
        { ...row, slideCategory: 'video', dislikes: 2, totalViews: 5, completionTime: 0.5 },
        { ...row, slideCategory: 'quiz', likes: 1, totalViews: 2, completionTime: 0.25 },
        { ...row, active: false, totalViews: 100 },
        { ...row, isPublished: false, totalViews: 100 },
        { ...row, isCategory: true, totalViews: 100 },
      ]),
    ).toEqual({
      nbrDocument: 1,
      nbrVideo: 1,
      nbrInfographic: 0,
      nbrArticle: 0,
      nbrQuiz: 1,
      totalSlides: 3,
      totalViews: 17,
      totalVotes: 1,
      totalTime: 2.25,
    });
  });
});

describe('channelUserStatistics (:369-379)', () => {
  test('a completed attendee is at 100 percent', () => {
    expect(
      channelUserStatistics({ memberStatus: 'completed', completedSlidesCount: 0, totalSlides: 3 }),
    ).toEqual({ completed: true, completion: 100 });
  });

  test('the percentage is rounded like Python (halves to even)', () => {
    // test_statistics.py test_channel_user_statistics: 100 * 1 / 8 = 12.5.
    expect(
      channelUserStatistics({ memberStatus: 'joined', completedSlidesCount: 1, totalSlides: 8 }),
    ).toEqual({ completed: false, completion: 12 });
    expect(
      channelUserStatistics({ memberStatus: 'ongoing', completedSlidesCount: 2, totalSlides: 3 }),
    ).toEqual({ completed: false, completion: 67 });
  });

  test('a zero total divides by one', () => {
    expect(
      channelUserStatistics({ memberStatus: 'joined', completedSlidesCount: 0, totalSlides: 0 }),
    ).toEqual({ completed: false, completion: 0 });
  });
});

describe('partnerHasNewContent (:411-427)', () => {
  test('a new slide not completed yet is new content', () => {
    expect(partnerHasNewContent({ newPublishedSlideIds: [1n, 2n], completedSlideIds: [1n] })).toBe(
      true,
    );
    expect(
      partnerHasNewContent({ newPublishedSlideIds: [1n, 2n], completedSlideIds: [1n, 2n] }),
    ).toBe(false);
    expect(partnerHasNewContent({ newPublishedSlideIds: [], completedSlideIds: [] })).toBe(false);
  });
});

describe('channelBackgroundImageUrl (:429-432)', () => {
  test('the asset follows the channel type', () => {
    expect(channelBackgroundImageUrl('training')).toBe(
      'website_slides/static/src/img/channel-training-default.jpg',
    );
    expect(channelBackgroundImageUrl('documentation')).toBe(
      'website_slides/static/src/img/channel-documentation-default.jpg',
    );
  });
});

describe('prerequisiteUserHasCompleted (:464-476)', () => {
  test('every prerequisite must be completed', () => {
    expect(
      prerequisiteUserHasCompleted({
        prerequisiteChannelIds: [1n, 2n],
        completedChannelIds: [1n, 2n, 3n],
      }),
    ).toBe(true);
    expect(
      prerequisiteUserHasCompleted({ prerequisiteChannelIds: [1n, 2n], completedChannelIds: [1n] }),
    ).toBe(false);
    expect(
      prerequisiteUserHasCompleted({ prerequisiteChannelIds: [], completedChannelIds: [] }),
    ).toBe(true);
  });
});

describe('partitionChannelSlides (:326-331)', () => {
  test('slides split into categories and content keeping order', () => {
    const slides = [
      { id: 1n, isCategory: false },
      { id: 2n, isCategory: true },
      { id: 3n, isCategory: false },
    ];
    expect(partitionChannelSlides(slides)).toEqual({
      categorySlides: [{ id: 2n, isCategory: true }],
      contentSlides: [
        { id: 1n, isCategory: false },
        { id: 3n, isCategory: false },
      ],
    });
  });
});
