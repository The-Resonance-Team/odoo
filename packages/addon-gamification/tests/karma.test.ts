import { describe, expect, test } from 'bun:test';

import {
  computeGain,
  computeKarma,
  computeKarmaGainPositions,
  consolidationReason,
  consolidationWindow,
  karmaTrackingFromAddKarma,
  karmaTrackingFromUserCreate,
  karmaTrackingFromUserWrite,
  normalizeTrackingValues,
  normalizeTrackingValuesList,
  originRefModelName,
  planKarmaTracking,
  rankUserIdsByKarmaGain,
  type KarmaOrigin,
  type KarmaTrackingRecord,
} from '../index';

// Odoo 20 source: odoo-old/addons/gamification/models/
// gamification_karma_tracking.py and res_users.py; the tracking data mirrors
// tests/test_karma_tracking.py.

const ADMIN: KarmaOrigin = { id: 2, model: 'res.users', displayName: 'Admin' };

function tracking(
  id: number,
  userId: number,
  oldValue: number,
  newValue: number,
  trackingDate: string,
): KarmaTrackingRecord {
  return { id, userId, oldValue, newValue, trackingDate };
}

/** test_user: two +20 gains (June 1, July 1); test_user_2: twenty +10 gains every two days from June 1. */
function testUser2Trackings(): KarmaTrackingRecord[] {
  const rows: KarmaTrackingRecord[] = [];
  const dates = [
    '2021-06-01',
    '2021-06-03',
    '2021-06-05',
    '2021-06-07',
    '2021-06-09',
    '2021-06-11',
    '2021-06-13',
    '2021-06-15',
    '2021-06-17',
    '2021-06-19',
    '2021-06-21',
    '2021-06-23',
    '2021-06-25',
    '2021-06-27',
    '2021-06-29',
    '2021-07-01',
    '2021-07-03',
    '2021-07-05',
    '2021-07-07',
    '2021-07-09',
  ];
  dates.forEach((day, step) => {
    rows.push(tracking(10 + step, 2, step * 10, (step + 1) * 10, `${day} 10:00:00`));
  });
  return rows;
}

function testTrackings(): KarmaTrackingRecord[] {
  return [
    tracking(1, 1, 0, 20, '2021-06-01 10:00:00'),
    tracking(2, 1, 20, 40, '2021-07-01 10:00:00'),
    ...testUser2Trackings(),
  ];
}

describe('computeGain (gamification_karma_tracking.py:37-40)', () => {
  test('new value minus the old value or zero', () => {
    expect(computeGain(139, 150)).toBe(11);
    expect(computeGain(0, 5)).toBe(5);
    expect(computeGain(false, 5)).toBe(5);
    expect(computeGain(null, 5)).toBe(5);
  });
});

describe('normalizeTrackingValues (gamification_karma_tracking.py:51-68)', () => {
  const karma = new Map([[1, 139]]);

  test('fills a missing old value from the user karma', () => {
    expect(normalizeTrackingValues({ userId: 1, newValue: 150 }, karma)).toEqual({
      userId: 1,
      newValue: 150,
      oldValue: 139,
    });
    // Without a user id there is nothing to look up.
    expect(normalizeTrackingValues({ newValue: 150 }, karma)).toEqual({ newValue: 150 });
  });

  test('a gain with an old value becomes the new value', () => {
    expect(normalizeTrackingValues({ userId: 1, gain: 5 }, karma)).toEqual({
      userId: 1,
      oldValue: 139,
      newValue: 144,
    });
    expect(normalizeTrackingValues({ userId: 1, oldValue: 0, gain: 5 }, karma)).toEqual({
      userId: 1,
      oldValue: 0,
      newValue: 5,
    });
  });

  test('a gain without an old value stays a gain', () => {
    expect(normalizeTrackingValues({ gain: 5, newValue: 100 }, new Map())).toEqual({
      gain: 5,
      newValue: 100,
    });
  });

  test('the list form keeps the order', () => {
    expect(
      normalizeTrackingValuesList(
        [
          { gain: 1, oldValue: 2 },
          { userId: 1, newValue: 3 },
        ],
        karma,
      ),
    ).toEqual([
      { oldValue: 2, newValue: 3 },
      { userId: 1, newValue: 3, oldValue: 139 },
    ]);
  });
});

describe('planKarmaTracking and the users karma hooks (res_users.py:71-125)', () => {
  const user = { id: 1, karma: 32 };

  test('builds the tracking row with the origin in the reason', () => {
    expect(planKarmaTracking([{ user, values: { gain: 38 } }], ADMIN)).toEqual([
      {
        userId: 1,
        oldValue: 32,
        newValue: 70,
        originRef: 'res.users,2',
        reason: 'Add Manually (Admin #2)',
      },
    ]);
  });

  test('an explicit source and reason win', () => {
    const other: KarmaOrigin = { id: 3, model: 'res.users', displayName: 'Other' };
    const [entry] = planKarmaTracking(
      [{ user, values: { gain: 1, source: other, reason: 'Test Reason' } }],
      ADMIN,
    );
    expect(entry.reason).toBe('Test Reason (Other #3)');
    expect(entry.originRef).toBe('res.users,3');
  });

  test('an explicit old value wins over the user karma', () => {
    const [entry] = planKarmaTracking([{ user, values: { gain: 10, oldValue: 0 } }], ADMIN);
    expect(entry.oldValue).toBe(0);
    expect(entry.newValue).toBe(10);
  });

  test('create only tracks a truthy karma', () => {
    expect(karmaTrackingFromUserCreate({ id: 1, karma: 0 }, 32, ADMIN)[0]).toEqual({
      userId: 1,
      oldValue: 0,
      newValue: 32,
      originRef: 'res.users,2',
      reason: 'User Creation (Admin #2)',
    });
    expect(karmaTrackingFromUserCreate({ id: 1, karma: 0 }, 0, ADMIN)).toEqual([]);
    expect(karmaTrackingFromUserCreate({ id: 1, karma: 0 }, false, ADMIN)).toEqual([]);
  });

  test('write tracks only a changed karma', () => {
    expect(karmaTrackingFromUserWrite({ id: 1, karma: 32 }, 100, ADMIN)[0]).toEqual({
      userId: 1,
      oldValue: 32,
      newValue: 100,
      originRef: 'res.users,2',
      reason: 'Add Manually (Admin #2)',
    });
    expect(karmaTrackingFromUserWrite({ id: 1, karma: 32 }, 32, ADMIN)).toEqual([]);
  });

  test('_add_karma takes a source and a reason', () => {
    const [entry] = karmaTrackingFromAddKarma({ id: 1, karma: 32 }, 38, ADMIN);
    expect(entry.newValue).toBe(70);
    expect(entry.reason).toBe('Add Manually (Admin #2)');
  });
});

describe('computeKarma (res_users.py:21-46)', () => {
  test('takes the latest tracking per user, 0 when none', () => {
    const values = computeKarma(
      [1, 2, 3],
      [
        tracking(1, 1, 0, 20, '2021-06-01 10:00:00'),
        tracking(2, 1, 20, 40, '2021-07-01 10:00:00'),
        tracking(3, 2, 0, 10, '2021-06-01 10:00:00'),
      ],
    );
    expect(values.get(1)).toBe(40);
    expect(values.get(2)).toBe(10);
    expect(values.get(3)).toBe(0);
  });

  test('the id breaks a tracking date tie', () => {
    const values = computeKarma(
      [1],
      [tracking(5, 1, 0, 50, '2021-06-01 10:00:00'), tracking(6, 1, 50, 60, '2021-06-01 10:00:00')],
    );
    expect(values.get(1)).toBe(60);
  });
});

describe('rankUserIdsByKarmaGain (res_users.py:127-157)', () => {
  const userIds = [1, 2];
  const trackings = testTrackings();

  test('all time ranks by total gain, then id descending', () => {
    expect(rankUserIdsByKarmaGain(userIds, trackings)).toEqual([2, 1]);
  });

  test('a to date is inclusive', () => {
    expect(rankUserIdsByKarmaGain(userIds, trackings, { toDate: '2021-06-02' })).toEqual([1, 2]);
  });

  test('a from date is inclusive', () => {
    expect(rankUserIdsByKarmaGain(userIds, trackings, { fromDate: '2021-07-01' })).toEqual([2, 1]);
  });

  test('limit and offset paginate', () => {
    expect(rankUserIdsByKarmaGain(userIds, trackings, {}, 1)).toEqual([2]);
    expect(rankUserIdsByKarmaGain(userIds, trackings, {}, 1, 1)).toEqual([1]);
  });

  test('users without trackings count zero', () => {
    expect(rankUserIdsByKarmaGain([3, 1, 2], trackings)).toEqual([2, 1, 3]);
  });
});

describe('computeKarmaGainPositions (res_users.py:159-216)', () => {
  const trackings = testTrackings();

  test('returns the absolute position of the selected users', () => {
    expect(computeKarmaGainPositions([1, 2], trackings, [1, 2])).toEqual([
      { userId: 2, karmaGainTotal: 200, karmaPosition: 1 },
      { userId: 1, karmaGainTotal: 40, karmaPosition: 2 },
    ]);
  });

  test('honours the same period filters', () => {
    expect(computeKarmaGainPositions([1, 2], trackings, [1, 2], { toDate: '2021-06-02' })).toEqual([
      { userId: 1, karmaGainTotal: 20, karmaPosition: 1 },
      { userId: 2, karmaGainTotal: 10, karmaPosition: 2 },
    ]);
    expect(
      computeKarmaGainPositions([1, 2], trackings, [1, 2], { fromDate: '2021-07-01' }),
    ).toEqual([
      { userId: 2, karmaGainTotal: 50, karmaPosition: 1 },
      { userId: 1, karmaGainTotal: 20, karmaPosition: 2 },
    ]);
  });

  test('an empty selection is empty', () => {
    expect(computeKarmaGainPositions([1, 2], trackings, [])).toEqual([]);
  });
});

describe('consolidation window (gamification_karma_tracking.py:71-79)', () => {
  test('is the month two months before today', () => {
    expect(consolidationWindow('2021-02-02')).toEqual({
      fromDate: '2020-12-01',
      toDate: '2020-12-31',
    });
    expect(consolidationReason('2020-12-01', '2020-12-31')).toBe(
      'Consolidation from 2020-12-01 to 2020-12-31',
    );
  });
});

describe('originRefModelName (gamification_karma_tracking.py:42-48)', () => {
  test('splits the reference', () => {
    expect(originRefModelName('res.users,2')).toBe('res.users');
    expect(originRefModelName(false)).toBe(false);
  });
});
