import { describe, expect, test } from 'bun:test';

import {
  ALL_USERS_BASE_DOMAIN,
  ALL_USERS_ORDER,
  PAGER_MAX_PAGES,
  USERS_PER_PAGE,
  allUsersDomain,
  applyCurrentUserPosition,
  applyKarmaPositions,
  computePageCount,
  computePagerScope,
  groupByOrAll,
  karmaGainRange,
  positionMapFromResults,
  prepareRenderValues,
  shouldIncludeCurrentUser,
  top3Users,
} from '../index';
import type { KarmaPositionData } from '../index';

// Odoo 20 source: odoo-old/addons/website_profile/controllers/main.py:207-310.
// The Odoo test test_leaderboard_pagination_by_period exercises the ranking
// through the database; the date boundaries it implies are tested here, the
// ranking itself belongs to addon-gamification.

const day = (year: number, month: number, date: number, hours = 0): Date =>
  new Date(year, month - 1, date, hours);

describe('allUsersDomain (main.py:211-221)', () => {
  test('without a search term: karma > 1 and published', () => {
    expect(ALL_USERS_BASE_DOMAIN).toEqual([
      ['karma', '>', 1],
      ['website_published', '=', true],
    ]);
    expect(allUsersDomain()).toEqual(ALL_USERS_BASE_DOMAIN);
    expect(allUsersDomain('')).toEqual(ALL_USERS_BASE_DOMAIN);
    expect(allUsersDomain(null)).toEqual(ALL_USERS_BASE_DOMAIN);
  });

  test('with a search term: (name or company) AND the base domain', () => {
    expect(allUsersDomain('bob')).toEqual([
      '&',
      '&',
      '|',
      ['name', 'ilike', 'bob'],
      ['partner_id.commercial_company_name', 'ilike', 'bob'],
      ['karma', '>', 1],
      ['website_published', '=', true],
    ]);
  });
});

describe('pager values (main.py:23-24,227-230)', () => {
  test('constants', () => {
    expect(USERS_PER_PAGE).toBe(30);
    expect(PAGER_MAX_PAGES).toBe(5);
  });

  test('page count is ceil(users / per page)', () => {
    expect(computePageCount(0)).toBe(0);
    expect(computePageCount(1)).toBe(1);
    expect(computePageCount(30)).toBe(1);
    expect(computePageCount(31)).toBe(2);
    expect(computePageCount(61)).toBe(3);
    expect(computePageCount(5, 2)).toBe(3);
  });

  test('scope is page_count below the max, else the max (strict <)', () => {
    expect(computePagerScope(4)).toBe(4);
    expect(computePagerScope(5)).toBe(5);
    expect(computePagerScope(6)).toBe(5);
    expect(computePagerScope(1, 2)).toBe(1);
  });
});

describe('group_by render values (main.py:214-219)', () => {
  test('a falsy group_by becomes all', () => {
    expect(groupByOrAll()).toBe('all');
    expect(groupByOrAll('')).toBe('all');
    expect(groupByOrAll(null)).toBe('all');
    expect(groupByOrAll('week')).toBe('week');
    expect(groupByOrAll('month')).toBe('month');
  });

  test('search is null when absent and kept when given', () => {
    expect(prepareRenderValues()).toEqual({ search: null, groupBy: 'all' });
    expect(prepareRenderValues({ searchTerm: '', groupBy: 'week' })).toEqual({
      search: '',
      groupBy: 'week',
    });
    expect(prepareRenderValues({ searchTerm: 'bob' })).toEqual({ search: 'bob', groupBy: 'all' });
  });
});

describe('karmaGainRange (main.py:235-242,299-310)', () => {
  test('week is today minus 7 days', () => {
    expect(karmaGainRange('week', day(2026, 12, 20))).toEqual({
      fromDate: day(2026, 12, 13),
      toDate: day(2026, 12, 20),
    });
  });

  test('month is today minus one month', () => {
    expect(karmaGainRange('month', day(2026, 12, 20))).toEqual({
      fromDate: day(2026, 11, 20),
      toDate: day(2026, 12, 20),
    });
  });

  test('relativedelta clamps the day to the target month length', () => {
    expect(karmaGainRange('month', day(2026, 3, 31)).fromDate).toEqual(day(2026, 2, 28));
    expect(karmaGainRange('month', day(2026, 1, 31)).fromDate).toEqual(day(2025, 12, 31));
  });

  test('anything else has no from_date, and only the date part is used', () => {
    expect(karmaGainRange('all', day(2026, 12, 20, 15))).toEqual({
      fromDate: null,
      toDate: day(2026, 12, 20),
    });
    expect(karmaGainRange(undefined, day(2026, 12, 20))).toEqual({
      fromDate: null,
      toDate: day(2026, 12, 20),
    });
  });
});

describe('position maps (main.py:262-277,291-297)', () => {
  test('results are keyed by user id', () => {
    const map = positionMapFromResults([
      { userId: 1, karmaPosition: 2, karmaGainTotal: 3 },
      { userId: 2 },
    ]);
    expect([...map.entries()]).toEqual([
      [1, { karmaPosition: 2, karmaGainTotal: 3 }],
      [2, { karmaPosition: undefined, karmaGainTotal: undefined }],
    ]);
  });

  test('missing users get max_position + 1 and rows sort stably by position', () => {
    const users = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
    const map = new Map<number, KarmaPositionData>([
      [1, { karmaPosition: 3, karmaGainTotal: 10 }],
      [2, { karmaPosition: 1, karmaGainTotal: 5 }],
      [3, { karmaPosition: 5 }],
    ]);
    expect(applyKarmaPositions(users, map)).toEqual([
      { id: 2, position: 1, karmaGain: 5 },
      { id: 1, position: 3, karmaGain: 10 },
      { id: 3, position: 5, karmaGain: 0 },
      { id: 4, position: 6, karmaGain: 0 },
    ]);
  });

  test('max defaults to 1 only on an empty map', () => {
    expect(applyKarmaPositions([{ id: 1 }], new Map())).toEqual([
      { id: 1, position: 2, karmaGain: 0 },
    ]);
    const negative = new Map<number, KarmaPositionData>([
      [1, { karmaPosition: -5 }],
      [2, { karmaPosition: -2 }],
    ]);
    expect(applyKarmaPositions([{ id: 1 }, { id: 2 }, { id: 3 }], negative)).toEqual([
      { id: 1, position: -5, karmaGain: 0 },
      { id: 2, position: -2, karmaGain: 0 },
      { id: 3, position: -1, karmaGain: 0 },
    ]);
  });

  test('equal positions keep the input order (stable sort)', () => {
    const map = new Map<number, KarmaPositionData>([
      [1, { karmaPosition: 1 }],
      [2, { karmaPosition: 1 }],
    ]);
    expect(applyKarmaPositions([{ id: 2 }, { id: 1 }], map).map((user) => user.id)).toEqual([2, 1]);
  });

  test('the current user falls back to position 0, not max + 1', () => {
    expect(applyCurrentUserPosition({ id: 9 }, { karmaPosition: 4, karmaGainTotal: 7 })).toEqual({
      id: 9,
      position: 4,
      karmaGain: 7,
    });
    expect(applyCurrentUserPosition({ id: 9 }, null)).toEqual({ id: 9, position: 0, karmaGain: 0 });
    expect(
      applyCurrentUserPosition({ id: 9 }, { karmaPosition: null, karmaGainTotal: null }),
    ).toEqual({
      id: 9,
      position: 0,
      karmaGain: 0,
    });
  });

  test('the current user is added when published, karma truthy and not listed', () => {
    const base = { websitePublished: true, karma: 10, userId: 9, listedUserIds: [1, 2] };
    expect(shouldIncludeCurrentUser(base)).toBe(true);
    expect(shouldIncludeCurrentUser({ ...base, karma: 0 })).toBe(false);
    expect(shouldIncludeCurrentUser({ ...base, karma: -1 })).toBe(true);
    expect(shouldIncludeCurrentUser({ ...base, websitePublished: false })).toBe(false);
    expect(shouldIncludeCurrentUser({ ...base, listedUserIds: [9] })).toBe(false);
  });
});

describe('top3Users and order (main.py:252-257,283)', () => {
  test('only page 1 without a search term shows the top three', () => {
    const users = ['a', 'b', 'c', 'd'];
    expect(top3Users(users)).toEqual(['a', 'b', 'c']);
    expect(top3Users(users, { page: 1 })).toEqual(['a', 'b', 'c']);
    expect(top3Users(users, { page: 2 })).toEqual([]);
    expect(top3Users(users, { searchTerm: 'bob' })).toEqual([]);
    expect(top3Users(users, { searchTerm: '', page: 1 })).toEqual(['a', 'b', 'c']);
  });

  test('the ungrouped order is karma DESC, id DESC', () => {
    expect(ALL_USERS_ORDER).toBe('karma DESC, id DESC');
  });
});
