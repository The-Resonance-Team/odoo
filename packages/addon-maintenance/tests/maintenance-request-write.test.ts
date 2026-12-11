import { describe, expect, test } from 'bun:test';

import {
  collectRequestPartnerIds,
  computeCancelRequestPlan,
  computeCreateCloseDate,
  computeNewFollowerPartnerIds,
  computeRequestTrackLogSubtype,
  computeResetRequestPlan,
  computeWriteCloseDate,
  planRecurringCopy,
  planRequestFollowerSubscribe,
  shouldResetStateOnStageChange,
} from '../index';

// Odoo 20 source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), lines 331-337 and 438-492. Odoo cases:
// addons/maintenance/tests/test_maintenance.py
// (test_forever_maintenance_repeat_type,
// test_done_maintenance_no_close_or_schedule_date) and
// addons/maintenance/tests/test_calendar_with_recurrence.py.

describe('computeCreateCloseDate (create, :438-448)', () => {
  test('a close date without a done state is cleared', () => {
    // test_done_maintenance_no_close_or_schedule_date flips the state.
    expect(
      computeCreateCloseDate({ closeDate: '2026-01-05', state: 'normal', today: '2026-01-06' }),
    ).toBeNull();
  });

  test('a done request without a close date gets today', () => {
    expect(computeCreateCloseDate({ closeDate: null, state: 'done', today: '2026-01-06' })).toBe(
      '2026-01-06',
    );
  });

  test('otherwise the close date is kept', () => {
    expect(
      computeCreateCloseDate({ closeDate: '2026-01-05', state: 'done', today: '2026-01-06' }),
    ).toBe('2026-01-05');
    expect(
      computeCreateCloseDate({ closeDate: null, state: 'normal', today: '2026-01-06' }),
    ).toBeNull();
  });
});

describe('shouldResetStateOnStageChange (write, :453-454)', () => {
  const base = { hasStageId: true, hasState: false, hasValues: true, state: 'approved' };

  test('a stage change resets approved and changes-requested requests', () => {
    expect(shouldResetStateOnStageChange(base)).toBe(true);
    expect(shouldResetStateOnStageChange({ ...base, state: 'changes_requested' })).toBe(true);
  });

  test('other states or an explicit state value are left alone', () => {
    expect(shouldResetStateOnStageChange({ ...base, state: 'normal' })).toBe(false);
    expect(shouldResetStateOnStageChange({ ...base, hasState: true })).toBe(false);
    expect(shouldResetStateOnStageChange({ ...base, hasStageId: false })).toBe(false);
    expect(shouldResetStateOnStageChange({ ...base, hasValues: false })).toBe(false);
  });
});

describe('planRecurringCopy (write, :455-468)', () => {
  const base = {
    state: 'done',
    maintenanceType: 'preventive',
    recurringMaintenance: true,
    scheduleDate: '2026-01-05 09:00:00',
    repeatUnit: 'week' as const,
    repeatInterval: 1,
    duration: 2,
    repeatType: 'forever',
    repeatUntil: null,
    now: '2026-01-05 10:00:00',
  };

  test('a done preventive recurring request is copied one interval later', () => {
    // test_forever_maintenance_repeat_type: the copy is in the normal state.
    expect(planRecurringCopy(base)).toEqual({
      scheduleDate: '2026-01-12 09:00:00',
      scheduleEnd: '2026-01-12 11:00:00',
    });
  });

  test('a missing schedule date uses now', () => {
    expect(planRecurringCopy({ ...base, scheduleDate: null })).toEqual({
      scheduleDate: '2026-01-12 10:00:00',
      scheduleEnd: '2026-01-12 12:00:00',
    });
  });

  test('a zero duration copies a one-hour slot', () => {
    expect(planRecurringCopy({ ...base, duration: 0 })?.scheduleEnd).toBe('2026-01-12 10:00:00');
  });

  test('until copies only while the new date is not after the end date', () => {
    const until = { ...base, repeatType: 'until' };
    expect(planRecurringCopy({ ...until, repeatUntil: '2026-01-11' })).toBeNull();
    expect(planRecurringCopy({ ...until, repeatUntil: '2026-01-12' })).not.toBeNull();
  });

  test('an until request without an end date copies nothing', () => {
    expect(planRecurringCopy({ ...base, repeatType: 'until' })).toBeNull();
  });

  test('only done preventive recurring requests are copied', () => {
    expect(planRecurringCopy({ ...base, state: 'normal' })).toBeNull();
    expect(planRecurringCopy({ ...base, maintenanceType: 'corrective' })).toBeNull();
    expect(planRecurringCopy({ ...base, recurringMaintenance: false })).toBeNull();
  });

  test('a monthly interval clamps the day', () => {
    expect(
      planRecurringCopy({
        ...base,
        scheduleDate: '2026-01-31 09:00:00',
        repeatUnit: 'month',
      })?.scheduleDate,
    ).toBe('2026-02-28 09:00:00');
  });
});

describe('computeWriteCloseDate (write, :469-471)', () => {
  test('done stamps today', () => {
    expect(
      computeWriteCloseDate({ state: 'done', closeDate: '2026-01-01', today: '2026-01-06' }),
    ).toBe('2026-01-06');
  });

  test('another state value clears an existing close date', () => {
    expect(
      computeWriteCloseDate({ state: 'normal', closeDate: '2026-01-01', today: '2026-01-06' }),
    ).toBeNull();
  });

  test('without a state value the close date is untouched', () => {
    expect(
      computeWriteCloseDate({ state: null, closeDate: '2026-01-01', today: '2026-01-06' }),
    ).toBe('2026-01-01');
  });
});

describe('cancel and reset plans (:331-337)', () => {
  test('cancel clears the recurrence', () => {
    expect(computeCancelRequestPlan()).toEqual({
      state: 'cancelled',
      recurringMaintenance: false,
    });
  });

  test('reset returns to the first stage', () => {
    expect(computeResetRequestPlan(5n)).toEqual({ state: 'normal', stageId: 5n });
    expect(computeResetRequestPlan(null)).toEqual({ state: 'normal', stageId: null });
  });
});

describe('followers (:483-492)', () => {
  test('the owner partner comes before the technicians, deduplicated', () => {
    expect(
      collectRequestPartnerIds({ ownerPartnerId: 1n, technicianPartnerIds: [2n, 1n, 3n] }),
    ).toEqual([1n, 2n, 3n]);
    expect(collectRequestPartnerIds({ ownerPartnerId: null, technicianPartnerIds: [] })).toEqual(
      [],
    );
  });

  test('only missing followers are subscribed', () => {
    const existingRows = [
      {
        followerId: 90n,
        resModel: 'maintenance.request',
        resId: 7n,
        partnerId: 2n,
        subtypeIds: [],
      },
    ];
    expect(
      planRequestFollowerSubscribe({
        requestId: 7n,
        ownerPartnerId: 1n,
        technicianPartnerIds: [2n, 3n],
        existingRows,
      }),
    ).toEqual([1n, 3n]);
  });

  test('a follower row of another request does not count', () => {
    expect(
      planRequestFollowerSubscribe({
        requestId: 7n,
        ownerPartnerId: 1n,
        technicianPartnerIds: [2n],
        existingRows: [
          {
            followerId: 90n,
            resModel: 'maintenance.request',
            resId: 8n,
            partnerId: 2n,
            subtypeIds: [],
          },
        ],
      }),
    ).toEqual([1n, 2n]);
  });

  test('the write snapshot difference is the new partner set', () => {
    expect(
      computeNewFollowerPartnerIds({
        ownerPartnerId: 1n,
        technicianPartnerIds: [2n, 3n],
        existingPartnerIds: [2n],
      }),
    ).toEqual([1n, 3n]);
  });
});

describe('computeRequestTrackLogSubtype (_track_log_get_default_subtype, :254-258)', () => {
  test('a stage change uses the status subtype', () => {
    expect(
      computeRequestTrackLogSubtype({
        trackInitValues: ['stage_id', 'name'],
        stageSubtypeId: 32n,
        defaultSubtypeId: null,
      }),
    ).toBe(32n);
  });

  test('another tracked field keeps the default subtype', () => {
    expect(
      computeRequestTrackLogSubtype({
        trackInitValues: ['name'],
        stageSubtypeId: 32n,
        defaultSubtypeId: 31n,
      }),
    ).toBe(31n);
  });
});
