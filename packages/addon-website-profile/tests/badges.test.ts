import { describe, expect, test } from 'bun:test';

import {
  badgeImageKind,
  badgeLevelImagePath,
  countPublishedBadges,
  prepareBadgesDomain,
  ranksBadgesUrl,
  shouldLoadRanks,
  sortBadgesByGrantedCount,
  sortRanksByKarmaMinDesc,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_profile/controllers/main.py:156-181
// and views/website_profile.xml:168-170,265-306,381-389. No Odoo unit test
// covers these helpers, so the cases derive from the source.

describe('prepareBadgesDomain (_prepare_badges_domain, main.py:156-163)', () => {
  test('published badges only when no category is given', () => {
    expect(prepareBadgesDomain()).toEqual([['website_published', '=', true]]);
    expect(prepareBadgesDomain({})).toEqual([['website_published', '=', true]]);
  });

  test('the category key is ANDed in front, even when empty: Odoo checks `in kwargs`', () => {
    expect(prepareBadgesDomain({ badgeCategory: 'training' })).toEqual([
      '&',
      ['challenge_ids.challenge_category', '=', 'training'],
      ['website_published', '=', true],
    ]);
    expect(prepareBadgesDomain({ badgeCategory: '' })).toEqual([
      '&',
      ['challenge_ids.challenge_category', '=', ''],
      ['website_published', '=', true],
    ]);
  });
});

describe('shouldLoadRanks (main.py:167-169)', () => {
  test('ranks load only without a badge_category key', () => {
    expect(shouldLoadRanks()).toBe(true);
    expect(shouldLoadRanks({})).toBe(true);
    expect(shouldLoadRanks({ badgeCategory: 'training' })).toBe(false);
    expect(shouldLoadRanks({ badgeCategory: '' })).toBe(false);
  });
});

describe('sortBadgesByGrantedCount (main.py:173)', () => {
  test('descending, stable for ties, without mutating the input', () => {
    const badges = [
      { id: 'a', grantedUsersCount: 2 },
      { id: 'b', grantedUsersCount: 5 },
      { id: 'c', grantedUsersCount: 5 },
      { id: 'd', grantedUsersCount: 1 },
    ];
    expect(sortBadgesByGrantedCount(badges).map((badge) => badge.id)).toEqual(['b', 'c', 'a', 'd']);
    expect(badges.map((badge) => badge.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('sortRanksByKarmaMinDesc (main.py:169)', () => {
  test('descending karma minimum, stable for ties', () => {
    const ranks = [
      { name: 'a', karmaMin: 0 },
      { name: 'b', karmaMin: 300 },
      { name: 'c', karmaMin: 300 },
      { name: 'd', karmaMin: 100 },
    ];
    expect(sortRanksByKarmaMinDesc(ranks).map((rank) => rank.name)).toEqual(['b', 'c', 'd', 'a']);
  });
});

describe('badge displays (views:168-170,381-389)', () => {
  test('the sidebar counts only published badges', () => {
    expect(
      countPublishedBadges([
        { badgeWebsitePublished: true },
        { badgeWebsitePublished: false },
        { badgeWebsitePublished: true },
      ]),
    ).toBe(2);
    expect(countPublishedBadges([])).toBe(0);
  });

  test('the level svg needs no image and a level', () => {
    expect(badgeImageKind({ hasImage: false, level: 'bronze' })).toBe('level-svg');
    expect(badgeImageKind({ hasImage: true, level: 'bronze' })).toBe('image');
    expect(badgeImageKind({ hasImage: false, level: null })).toBe('image');
    expect(badgeImageKind({ hasImage: false })).toBe('image');
    expect(badgeLevelImagePath('gold')).toBe('/website_profile/static/src/img/badge_gold.svg');
  });
});

describe('ranksBadgesUrl (views:292-304)', () => {
  test('the category query appears only without badges and with a category', () => {
    expect(ranksBadgesUrl({ hasBadges: false, badgeCategory: 'training' })).toBe(
      '/profile/ranks_badges?badge_category=training',
    );
    expect(ranksBadgesUrl({ hasBadges: true, badgeCategory: 'training' })).toBe(
      '/profile/ranks_badges',
    );
    expect(ranksBadgesUrl({ hasBadges: false })).toBe('/profile/ranks_badges');
    expect(ranksBadgesUrl({ hasBadges: false, badgeCategory: '' })).toBe('/profile/ranks_badges');
  });
});
