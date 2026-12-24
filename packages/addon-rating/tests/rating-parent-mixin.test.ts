import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_RATING_SATISFACTION_DAYS,
  computeRatingPercentageSatisfaction,
  ratingSatisfactionMinDate,
  searchParentRatingAvg,
} from '../index';

// Odoo 20 source: odoo-old/addons/rating/models/rating_parent_mixin.py
//   satisfaction days :15, compute :31-55, search avg :57-73.

describe('DEFAULT_RATING_SATISFACTION_DAYS', () => {
  test('is no day limit', () => {
    expect(DEFAULT_RATING_SATISFACTION_DAYS).toBeNull();
  });
});

describe('computeRatingPercentageSatisfaction', () => {
  test('computes count, happy percentage, average and average percentage', () => {
    const result = computeRatingPercentageSatisfaction(
      [1, 2],
      [
        { parentResId: 1, rating: 5, count: 2 },
        { parentResId: 1, rating: 3, count: 1 },
        { parentResId: 2, rating: 1, count: 1 },
      ],
    );
    const parent1 = result.get(1)!;
    expect(parent1.ratingCount).toBe(3);
    expect(parent1.ratingPercentageSatisfaction).toBeCloseTo(200 / 3, 10);
    expect(parent1.ratingAvg).toBeCloseTo(13 / 3, 10);
    expect(parent1.ratingAvgPercentage).toBeCloseTo(13 / 15, 10);
    const parent2 = result.get(2)!;
    expect(parent2.ratingCount).toBe(1);
    expect(parent2.ratingPercentageSatisfaction).toBe(0);
    expect(parent2.ratingAvg).toBe(1);
    expect(parent2.ratingAvgPercentage).toBeCloseTo(0.2, 10);
  });

  test('is -1 for a parent without ratings', () => {
    const parent = computeRatingPercentageSatisfaction([9], []).get(9)!;
    expect(parent).toEqual({
      ratingCount: 0,
      ratingPercentageSatisfaction: -1,
      ratingAvg: 0,
      ratingAvgPercentage: 0,
    });
  });

  test('rejects a row for an unknown parent', () => {
    expect(() =>
      computeRatingPercentageSatisfaction([1], [{ parentResId: 2, rating: 5, count: 1 }]),
    ).toThrow(RangeError);
  });
});

describe('searchParentRatingAvg', () => {
  test('uses the shared operator decision', () => {
    const averages = new Map([
      [1, 4],
      [2, 2],
    ]);
    expect(searchParentRatingAvg('>', 3, averages)).toEqual([1]);
    expect(searchParentRatingAvg('unknown', 3, averages)).toBeNull();
  });
});

describe('ratingSatisfactionMinDate', () => {
  const now = new Date('2026-01-10T12:00:00Z');

  test('is null without a day limit', () => {
    expect(ratingSatisfactionMinDate(now, null)).toBeNull();
    expect(ratingSatisfactionMinDate(now, 0)).toBeNull();
  });

  test('is now minus the days as an Odoo UTC datetime string', () => {
    expect(ratingSatisfactionMinDate(now, 7)).toBe('2026-01-03 12:00:00');
  });
});
