import { describe, expect, test } from 'bun:test';

import {
  computeCreateDateClosed,
  computeDateClosedUpdate,
  computeDateLastStageUpdate,
  computeDateOpen,
  computeDayClose,
  computeDayOpen,
  computeStageChange,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py.
//   _compute_date_open              :345-349
//   _compute_date_last_stage_update :351-355
//   _compute_day_open               :357-366
//   _compute_day_close              :368-377

const now = new Date('2026-12-10T12:00:00Z');

describe('computeDateOpen', () => {
  test('an assigned lead without open date gets the transaction time', () => {
    expect(computeDateOpen({ dateOpen: null, userId: 5n, now })).toBe(now);
  });

  test('an unassigned lead stays empty', () => {
    expect(computeDateOpen({ dateOpen: null, userId: null, now })).toBeNull();
  });

  test('an existing open date is kept', () => {
    const dateOpen = new Date('2026-01-02T03:04:05Z');
    expect(computeDateOpen({ dateOpen, userId: 5n, now })).toBe(dateOpen);
  });
});

describe('computeDateLastStageUpdate', () => {
  test('an unset value gets the transaction time', () => {
    expect(computeDateLastStageUpdate({ dateLastStageUpdate: null, now })).toBe(now);
  });

  test('a set value is kept', () => {
    const dateLastStageUpdate = new Date('2026-01-02T03:04:05Z');
    expect(computeDateLastStageUpdate({ dateLastStageUpdate, now })).toBe(dateLastStageUpdate);
  });
});

describe('computeDayOpen', () => {
  test('a missing date is not computed', () => {
    const date = new Date('2026-01-01T00:00:00Z');
    expect(computeDayOpen({ createDate: null, endDate: date })).toBeNull();
    expect(computeDayOpen({ createDate: date, endDate: null })).toBeNull();
  });

  test('whole days between creation and assignment', () => {
    expect(
      computeDayOpen({
        createDate: new Date('2026-01-01T00:00:00Z'),
        endDate: new Date('2026-01-04T00:00:00Z'),
      }),
    ).toBe(3);
  });

  test('create_date is truncated to the second before the difference', () => {
    // The 900 ms are dropped, so the interval is exactly one day. Untruncated
    // it would be 23:59:59.1 and floor to zero.
    expect(
      computeDayOpen({
        createDate: new Date('2026-01-01T00:00:00.900Z'),
        endDate: new Date('2026-01-02T00:00:00Z'),
      }),
    ).toBe(1);
  });

  test('a negative interval keeps the floored day count', () => {
    // timedelta(seconds=-86399).days is -1, not zero; the compute takes abs().
    expect(
      computeDayOpen({
        createDate: new Date('2026-01-02T00:00:00Z'),
        endDate: new Date('2026-01-01T00:00:01Z'),
      }),
    ).toBe(1);
  });
});

describe('computeDayClose', () => {
  test('a missing date is not computed', () => {
    const date = new Date('2026-01-01T00:00:00Z');
    expect(computeDayClose({ createDate: null, endDate: date })).toBeNull();
    expect(computeDayClose({ createDate: date, endDate: null })).toBeNull();
  });

  test('whole days between creation and closing', () => {
    expect(
      computeDayClose({
        createDate: new Date('2026-01-01T00:00:00Z'),
        endDate: new Date('2026-01-05T00:00:00Z'),
      }),
    ).toBe(4);
  });

  test('create_date is not truncated here', () => {
    // 23:59:59.1 stays a fraction below one day.
    expect(
      computeDayClose({
        createDate: new Date('2026-01-01T00:00:00.900Z'),
        endDate: new Date('2026-01-02T00:00:00Z'),
      }),
    ).toBe(0);
  });

  test('a negative interval keeps the floored day count', () => {
    expect(
      computeDayClose({
        createDate: new Date('2026-01-02T00:00:00Z'),
        endDate: new Date('2026-01-01T00:00:01Z'),
      }),
    ).toBe(1);
  });
});

describe('computeStageChange', () => {
  test('no stage in the values means no stage work', () => {
    expect(
      computeStageChange({
        currentStageIds: [1n],
        newStageId: undefined,
        newStageIsWon: false,
        now,
      }),
    ).toEqual({ stageUpdated: false, stageIsWon: false });
  });

  test('writing the same stage on every lead is not a change', () => {
    expect(
      computeStageChange({ currentStageIds: [1n, 1n], newStageId: 1n, newStageIsWon: false, now }),
    ).toEqual({ stageUpdated: false, stageIsWon: false });
  });

  test('a stage change stamps the date and clears nothing else', () => {
    expect(
      computeStageChange({ currentStageIds: [1n, 2n], newStageId: 2n, newStageIsWon: false, now }),
    ).toEqual({ stageUpdated: true, stageIsWon: false, dateLastStageUpdate: now });
  });

  test('a won stage forces active and probability 100', () => {
    expect(
      computeStageChange({ currentStageIds: [1n], newStageId: 2n, newStageIsWon: true, now }),
    ).toEqual({
      stageUpdated: true,
      stageIsWon: true,
      dateLastStageUpdate: now,
      wonValues: { active: true, probability: 100, automatedProbability: 100 },
    });
  });

  test('resetting the stage is a change but not a won stage', () => {
    expect(
      computeStageChange({ currentStageIds: [1n], newStageId: null, newStageIsWon: true, now }),
    ).toEqual({ stageUpdated: true, stageIsWon: false, dateLastStageUpdate: now });
  });
});

describe('computeDateClosedUpdate', () => {
  test('probability 100 closes the lead', () => {
    expect(
      computeDateClosedUpdate({
        values: { probability: 100 },
        stageUpdated: true,
        stageIsWon: true,
        now,
      }),
    ).toBe(now);
  });

  test('an archived lead closes the lead', () => {
    expect(
      computeDateClosedUpdate({
        values: { active: false },
        stageUpdated: false,
        stageIsWon: false,
        now,
      }),
    ).toBe(now);
  });

  test('a positive probability clears the closing date', () => {
    expect(
      computeDateClosedUpdate({
        values: { probability: 50 },
        stageUpdated: false,
        stageIsWon: false,
        now,
      }),
    ).toBeNull();
  });

  test('a non-won stage change clears the closing date', () => {
    expect(
      computeDateClosedUpdate({
        values: {},
        stageUpdated: true,
        stageIsWon: false,
        now,
      }),
    ).toBeNull();
    // An explicit probability in the same write wins over the stage branch.
    expect(
      computeDateClosedUpdate({
        values: { probability: 0 },
        stageUpdated: true,
        stageIsWon: false,
        now,
      }),
    ).toBeUndefined();
  });

  test('nothing to decide leaves the date untouched', () => {
    expect(
      computeDateClosedUpdate({
        values: {},
        stageUpdated: false,
        stageIsWon: false,
        now,
      }),
    ).toBeUndefined();
  });
});

describe('computeCreateDateClosed', () => {
  test('a lead created in a won stage closes now', () => {
    expect(computeCreateDateClosed({ dateClosed: null, stageIsWon: true, now })).toBe(now);
  });

  test('an existing date is kept and a pending lead stays open', () => {
    const dateClosed = new Date('2026-01-01T00:00:00Z');
    expect(computeCreateDateClosed({ dateClosed, stageIsWon: true, now })).toBe(dateClosed);
    expect(computeCreateDateClosed({ dateClosed: null, stageIsWon: false, now })).toBeNull();
  });
});
