import { describe, expect, test } from 'bun:test';

import {
  computeDateLastStageUpdate,
  computeDateOpen,
  computeDayClose,
  computeDayOpen,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py.
//   _compute_date_open              :345-349
//   _compute_date_last_stage_update :351-355
//   _compute_day_open               :357-366
//   _compute_day_close              :368-377

const now = new Date('2026-12-10T12:00:00Z');

describe('computeDateOpen', () => {
  test('an assigned lead without open date gets the transaction time', () => {
    expect(computeDateOpen({ dateOpen: null, userId: 5, now })).toBe(now);
  });

  test('an unassigned lead stays empty', () => {
    expect(computeDateOpen({ dateOpen: null, userId: null, now })).toBeNull();
  });

  test('an existing open date is kept', () => {
    const dateOpen = new Date('2026-01-02T03:04:05Z');
    expect(computeDateOpen({ dateOpen, userId: 5, now })).toBe(dateOpen);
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
