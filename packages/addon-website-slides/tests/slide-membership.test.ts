import { describe, expect, test } from 'bun:test';

import {
  categoryCompleted,
  categoryCompletionTime,
  categorySlidesStatistics,
  embedViewsCount,
  isNewSlide,
  likeInfo,
  nextVote,
  planVotes,
  slideViewsCount,
  totalViews,
  userMembership,
} from '../index';

// Odoo 20 source: website_slides/models/slide_slide.py:188-190,255-328.
// Odoo cases: tests/test_statistics.py (slide user statistics).

describe('nextVote (_action_vote, :825-850)', () => {
  test('voting the same direction removes the vote', () => {
    expect(nextVote(0, true)).toBe(1);
    expect(nextVote(1, true)).toBe(0);
    expect(nextVote(-1, true)).toBe(1);
    expect(nextVote(0, false)).toBe(-1);
    expect(nextVote(-1, false)).toBe(0);
    expect(nextVote(1, false)).toBe(-1);
  });
});

describe('planVotes (:825-850)', () => {
  test('existing memberships toggle, new slides get a membership', () => {
    expect(
      planVotes({
        slideIds: [1n, 2n],
        slidePartners: [{ slideId: 1n, partnerId: 9n, vote: 1, completed: false }],
        upvote: true,
      }),
    ).toEqual({
      updates: [{ slideId: 1n, vote: 0 }],
      creates: [{ slideId: 2n, vote: 1 }],
    });
  });

  test('a dislike creates a -1 membership', () => {
    expect(planVotes({ slideIds: [2n], slidePartners: [], upvote: false }).creates).toEqual([
      { slideId: 2n, vote: -1 },
    ]);
  });
});

describe('likeInfo (:261-274)', () => {
  test('only +1 and -1 votes are counted', () => {
    expect(likeInfo([1, 1, -1, 0])).toEqual({ likes: 2, dislikes: 1 });
    expect(likeInfo([])).toEqual({ likes: 0, dislikes: 0 });
  });
});

describe('view counters (:256-301)', () => {
  test('total views is website plus public views', () => {
    expect(totalViews(1, 4)).toBe(5);
  });

  test('slide views count memberships and embed counts sum the embeds', () => {
    const partner = { slideId: 1n, partnerId: 9n, vote: 0, completed: false };
    expect(slideViewsCount([partner, { ...partner, partnerId: 10n }])).toBe(2);
    expect(embedViewsCount([{ countViews: 1 }, { countViews: 4 }])).toBe(5);
    expect(embedViewsCount([])).toBe(0);
  });
});

describe('userMembership (:385-398)', () => {
  test('the current partner membership or the empty defaults', () => {
    const rows = [{ slideId: 1n, partnerId: 9n, vote: -1, completed: true }];
    expect(userMembership({ slidePartners: rows, slideId: 1n, partnerId: 9n })).toEqual({
      userVote: -1,
      userHasCompleted: true,
    });
    expect(userMembership({ slidePartners: rows, slideId: 1n, partnerId: 10n })).toEqual({
      userVote: 0,
      userHasCompleted: false,
    });
  });
});

describe('isNewSlide (:188-190)', () => {
  const now = new Date('2026-12-20T12:00:00Z');

  test('a published slide newer than seven days is new', () => {
    expect(
      isNewSlide({ isPublished: true, publishedDate: new Date('2026-12-14T12:00:00Z'), now }),
    ).toBe(true);
  });

  test('seven days exactly is not newer', () => {
    expect(
      isNewSlide({ isPublished: true, publishedDate: new Date('2026-12-13T12:00:00Z'), now }),
    ).toBe(false);
  });

  test('an older or unpublished slide is not new', () => {
    expect(
      isNewSlide({ isPublished: true, publishedDate: new Date('2026-12-01T12:00:00Z'), now }),
    ).toBe(false);
    expect(isNewSlide({ isPublished: false, publishedDate: now, now })).toBe(false);
  });
});

describe('categoryCompleted (:322-328)', () => {
  test('an uncategorized slide is never in a completed category', () => {
    expect(categoryCompleted(null)).toBe(false);
  });

  test('a category is completed when every slide is (vacuously for none)', () => {
    expect(categoryCompleted([])).toBe(true);
    expect(categoryCompleted([true, true])).toBe(true);
    expect(categoryCompleted([true, false])).toBe(false);
  });
});

describe('categoryCompletionTime (:330-336)', () => {
  test('only published slides count', () => {
    expect(
      categoryCompletionTime([
        { isPublished: true, completionTime: 5 },
        { isPublished: true, completionTime: 1.5 },
        { isPublished: false, completionTime: 3 },
      ]),
    ).toBe(6.5);
  });
});

describe('categorySlidesStatistics (:303-320)', () => {
  test('published non-category slides are counted per category and type', () => {
    const slide = {
      categoryId: 1n,
      slideCategory: 'document',
      isPublished: true,
      isCategory: false,
    };
    expect(
      categorySlidesStatistics({
        categoryIds: [1n, 2n, 3n],
        slides: [
          slide,
          slide,
          { ...slide, slideCategory: 'video' },
          { ...slide, isPublished: false },
          { ...slide, isCategory: true },
          { ...slide, categoryId: null },
          { ...slide, categoryId: 2n, slideCategory: 'article' },
        ],
      }),
    ).toEqual([
      {
        categoryId: 1n,
        nbrDocument: 2,
        nbrVideo: 1,
        nbrInfographic: 0,
        nbrArticle: 0,
        nbrQuiz: 0,
        totalSlides: 3,
      },
      {
        categoryId: 2n,
        nbrDocument: 0,
        nbrVideo: 0,
        nbrInfographic: 0,
        nbrArticle: 1,
        nbrQuiz: 0,
        totalSlides: 1,
      },
      {
        categoryId: 3n,
        nbrDocument: 0,
        nbrVideo: 0,
        nbrInfographic: 0,
        nbrArticle: 0,
        nbrQuiz: 0,
        totalSlides: 0,
      },
    ]);
  });
});
