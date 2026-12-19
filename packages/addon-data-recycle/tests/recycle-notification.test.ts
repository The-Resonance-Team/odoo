import { describe, expect, test } from 'bun:test';

import {
  computeNotificationCutoff,
  computeNotifyDelta,
  isNotificationDue,
  selectNotificationPartnerIds,
} from '../index';

// Odoo 20 source: data_recycle_model.py:183-225.

const dueBase = {
  notifyUserCount: 1,
  notifyFrequency: 1,
  notifyFrequencyPeriod: 'weeks',
  lastNotification: null,
  now: new Date(Date.UTC(2024, 0, 8)),
};

describe('computeNotifyDelta (data_recycle_model.py:189-194)', () => {
  test('maps the period to the relativedelta unit', () => {
    expect(computeNotifyDelta(3, 'days')).toEqual({ days: 3 });
    expect(computeNotifyDelta(2, 'weeks')).toEqual({ weeks: 2 });
    expect(computeNotifyDelta(1, 'months')).toEqual({ months: 1 });
  });

  test('any other period takes the months branch', () => {
    expect(computeNotifyDelta(4, 'years')).toEqual({ months: 4 });
  });
});

describe('isNotificationDue (data_recycle_model.py:186-197)', () => {
  test('needs users and a frequency', () => {
    expect(isNotificationDue({ ...dueBase, notifyUserCount: 0 })).toBe(false);
    expect(isNotificationDue({ ...dueBase, notifyFrequency: 0 })).toBe(false);
  });

  test('a never-notified rule is due', () => {
    expect(isNotificationDue(dueBase)).toBe(true);
  });

  test('compares last_notification + delta strictly before now', () => {
    const lastNotification = new Date(Date.UTC(2024, 0, 1));
    expect(isNotificationDue({ ...dueBase, lastNotification })).toBe(false);
    expect(
      isNotificationDue({
        ...dueBase,
        lastNotification,
        now: new Date(Date.UTC(2024, 0, 8, 0, 0, 0, 1)),
      }),
    ).toBe(true);
  });

  test('clamps the day like relativedelta', () => {
    const lastNotification = new Date(Date.UTC(2024, 0, 31, 12));
    const month = { ...dueBase, notifyFrequencyPeriod: 'months', lastNotification };
    expect(isNotificationDue({ ...month, now: new Date(Date.UTC(2024, 1, 29, 12)) })).toBe(false);
    expect(isNotificationDue({ ...month, now: new Date(Date.UTC(2024, 2, 1)) })).toBe(true);
  });
});

describe('computeNotificationCutoff (data_recycle_model.py:203)', () => {
  test('subtracts the delta from today', () => {
    expect(computeNotificationCutoff('2024-03-31', { months: 1 })).toBe('2024-02-29');
    expect(computeNotificationCutoff('2024-03-31', { weeks: 1 })).toBe('2024-03-24');
    expect(computeNotificationCutoff('2024-03-31', { days: 1 })).toBe('2024-03-30');
  });
});

describe('selectNotificationPartnerIds (data_recycle_model.py:208)', () => {
  test('notifies nobody when no suggestion was created', () => {
    expect(selectNotificationPartnerIds([1, 2], 0)).toEqual([]);
    expect(selectNotificationPartnerIds([1, 2], 3)).toEqual([1, 2]);
  });
});
