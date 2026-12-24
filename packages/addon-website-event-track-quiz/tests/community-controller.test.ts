import { describe, expect, test } from 'bun:test';
import {
  LEADERBOARD_PAGER_MAX_PAGES,
  LEADERBOARD_VISITORS_PER_PAGE,
  computeLeaderboard,
  computeLeaderboardRenderValues,
} from '../index';
import type { LeaderboardVisitor, TrackVisitorPoints } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_track_quiz/controllers/
// community.py (pinned 67611077d3ee). The reference addon has no tests; the
// cases transcribe the leaderboard and pager decisions.

const visitors = new Map<bigint, LeaderboardVisitor>([
  [1n, { id: 1n, displayName: 'Alice' }],
  [2n, { id: 2n, displayName: 'Bob' }],
  [3n, { id: 3n, displayName: 'Carol' }],
]);

const rows: TrackVisitorPoints[] = [
  { visitorId: 2n, points: 9 },
  { visitorId: 1n, points: 5 },
  { visitorId: 3n, points: 1 },
];

describe('computeLeaderboard', () => {
  test('ranks the rows in their given order', () => {
    // _get_leaderboard :64-80.
    const values = computeLeaderboard({ rows, visitorsById: visitors, currentVisitorId: null });
    expect(values.visitors).toEqual([
      { visitorId: 2n, points: 9, position: 1 },
      { visitorId: 1n, points: 5, position: 2 },
      { visitorId: 3n, points: 1, position: 3 },
    ]);
    expect(values.top3Visitors).toEqual(values.visitors);
    expect(values.currentVisitorPosition).toBeNull();
  });

  test('the current visitor position is found', () => {
    // :78-79.
    expect(
      computeLeaderboard({ rows, visitorsById: visitors, currentVisitorId: 1n })
        .currentVisitorPosition,
    ).toBe(2);
  });

  test('a searched name filters case-insensitively but keeps positions', () => {
    // :76-80: position grows for every existing visitor, listed or not.
    const values = computeLeaderboard({
      rows,
      visitorsById: visitors,
      currentVisitorId: 3n,
      searchedName: 'AR',
    });
    expect(values.visitors).toEqual([{ visitorId: 3n, points: 1, position: 3 }]);
    expect(values.currentVisitorPosition).toBe(3);
    expect(values.searchedName).toBe('AR');
  });

  test('a missing visitor is skipped without consuming a position', () => {
    // :73-75 continue before the position increment.
    const values = computeLeaderboard({
      rows: [
        { visitorId: 99n, points: 10 },
        { visitorId: 1n, points: 5 },
      ],
      visitorsById: visitors,
      currentVisitorId: null,
    });
    expect(values.visitors).toEqual([{ visitorId: 1n, points: 5, position: 1 }]);
  });

  test('an empty search lists everyone and only three top visitors', () => {
    // :76 and :82-83.
    const values = computeLeaderboard({
      rows,
      visitorsById: visitors,
      currentVisitorId: null,
      searchedName: '',
    });
    expect(values.visitors).toHaveLength(3);
    expect(values.searchedName).toBe('');
    expect(values.top3Visitors).toHaveLength(3);
  });
});

describe('computeLeaderboardRenderValues', () => {
  const entries = Array.from({ length: 65 }, (_, index) => ({
    visitorId: BigInt(index + 1),
    points: 65 - index,
    position: index + 1,
  }));

  test('no visitors is page_count 0', () => {
    // :38-39, :51-52.
    expect(
      computeLeaderboardRenderValues({
        visitors: [],
        currentVisitorPosition: null,
        page: null,
      }),
    ).toEqual({ visitors: [], page: null, pageCount: 0, scope: 0, scrollToPosition: false });
  });

  test('no page means page 1 and the rows are sliced', () => {
    // :45-46, :50.
    const values = computeLeaderboardRenderValues({
      visitors: entries,
      currentVisitorPosition: null,
      page: null,
    });
    expect(values.page).toBe(1);
    expect(values.pageCount).toBe(3);
    expect(values.scope).toBe(3);
    expect(values.visitors).toHaveLength(LEADERBOARD_VISITORS_PER_PAGE);
    expect(values.visitors[0]?.visitorId).toBe(1n);
  });

  test('a later page slices its own window', () => {
    // :50.
    const values = computeLeaderboardRenderValues({
      visitors: entries,
      currentVisitorPosition: null,
      page: 3,
    });
    expect(values.visitors).toHaveLength(5);
    expect(values.visitors[0]?.visitorId).toBe(61n);
  });

  test('a known current visitor jumps to their page and scrolls', () => {
    // :42-44.
    const values = computeLeaderboardRenderValues({
      visitors: entries,
      currentVisitorPosition: 31,
      page: null,
    });
    expect(values.scrollToPosition).toBe(true);
    expect(values.page).toBe(2);
    expect(values.visitors[0]?.visitorId).toBe(31n);
  });

  test('the pager scope is capped at five pages', () => {
    // :47-49.
    const many = Array.from({ length: 200 }, (_, index) => ({
      visitorId: BigInt(index + 1),
      points: 0,
      position: index + 1,
    }));
    const values = computeLeaderboardRenderValues({
      visitors: many,
      currentVisitorPosition: null,
      page: 1,
    });
    expect(values.pageCount).toBe(7);
    expect(values.scope).toBe(LEADERBOARD_PAGER_MAX_PAGES);
  });
});
