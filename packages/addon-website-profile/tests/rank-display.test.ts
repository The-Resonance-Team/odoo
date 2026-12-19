import { describe, expect, test } from 'bun:test';

import {
  computeKarmaToNextRank,
  computeRankProgress,
  isProfileVerified,
  karmaGainBadgeClass,
  karmaGainLabel,
  karmaGainPeriodLabel,
  rankMedalImagePath,
} from '../index';

// Odoo 20 source: views/website_profile.xml:104-117,213-262,486,490-523.
// The expected values come from the QWeb expressions.

describe('computeRankProgress (profile_next_rank_card, views:216-230)', () => {
  test('percentage between the current and next rank, truncated', () => {
    expect(computeRankProgress({ karma: 150, rankKarmaMin: 100, nextRankKarmaMin: 300 })).toBe(25);
    // 100*1/200 = 0.5 -> int() -> 0
    expect(computeRankProgress({ karma: 101, rankKarmaMin: 100, nextRankKarmaMin: 300 })).toBe(0);
    // 100*-1/200 = -0.5 -> int() truncates toward zero -> 0, not -1
    expect(computeRankProgress({ karma: 99, rankKarmaMin: 100, nextRankKarmaMin: 300 })).toBe(0);
    expect(computeRankProgress({ karma: 50, rankKarmaMin: 100, nextRankKarmaMin: 300 })).toBe(-25);
  });

  test('a non-positive span is 0', () => {
    expect(computeRankProgress({ karma: 150, rankKarmaMin: 100, nextRankKarmaMin: 100 })).toBe(0);
    expect(computeRankProgress({ karma: 150, rankKarmaMin: 100, nextRankKarmaMin: 50 })).toBe(0);
  });

  test('next without current rank is 0, current alone is 100, none is 0', () => {
    expect(computeRankProgress({ karma: 150, nextRankKarmaMin: 300 })).toBe(0);
    expect(computeRankProgress({ karma: 150, rankKarmaMin: 100 })).toBe(100);
    expect(computeRankProgress({ karma: 150 })).toBe(0);
  });
});

describe('computeKarmaToNextRank (views:251)', () => {
  test('xp missing to the next rank, or the karma itself without a next rank', () => {
    expect(computeKarmaToNextRank({ karma: 150, nextRankKarmaMin: 300 })).toBe(150);
    expect(computeKarmaToNextRank({ karma: 150, nextRankKarmaMin: 100 })).toBe(-50);
    expect(computeKarmaToNextRank({ karma: 150 })).toBe(150);
  });
});

describe('karma gain display (views:490-493,515-523)', () => {
  test('the badge class is success only for a positive gain', () => {
    expect(karmaGainBadgeClass(5)).toBe('text-bg-success');
    expect(karmaGainBadgeClass(0)).toBe('text-bg-warning');
    expect(karmaGainBadgeClass(-5)).toBe('text-bg-warning');
  });

  test('the label prefixes + only for a positive gain', () => {
    expect(karmaGainLabel(5)).toBe('+ 5 XP');
    expect(karmaGainLabel(0)).toBe('0 XP');
    expect(karmaGainLabel(-5)).toBe('-5 XP');
  });

  test('the period caption follows group_by', () => {
    expect(karmaGainPeriodLabel('week')).toBe('this week');
    expect(karmaGainPeriodLabel('month')).toBe('this month');
    expect(karmaGainPeriodLabel('all')).toBe('All time ');
    expect(karmaGainPeriodLabel(undefined)).toBe('All time ');
  });
});

describe('isProfileVerified and the rank medal (views:115,486)', () => {
  test('only karma 0 is unverified', () => {
    expect(isProfileVerified(0)).toBe(false);
    expect(isProfileVerified(3)).toBe(true);
    expect(isProfileVerified(-1)).toBe(true);
  });

  test('the top3 medal is 1-based', () => {
    expect(rankMedalImagePath(0)).toBe('/website_profile/static/src/img/rank_1.svg');
    expect(rankMedalImagePath(2)).toBe('/website_profile/static/src/img/rank_3.svg');
  });
});
