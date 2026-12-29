import { describe, expect, test } from 'bun:test';

import {
  ALL_WEEKDAYS,
  checkAlertNotificationTime,
  computeAlertAvailableToday,
  computeAlertDefaults,
  computeAlertRecipientWeeks,
  formatOdooDateTime,
  parseOdooDateTime,
  planAlertChatNotification,
  planAlertCronSync,
  searchAlertAvailableToday,
  type AlertCronSyncInput,
} from '../index';

// Odoo 20 source: addons/lunch/tests/test_alert.py, test_alert dates are
// frozen at 2021-01-29 12:20 UTC (pinned 67611077d3ee).

const NOW = new Date(Date.UTC(2021, 0, 29, 12, 20));
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const base: Omit<AlertCronSyncInput, 'notificationTime'> = {
  now: NOW,
  lastCall: null,
  timeZone: 'America/New_York',
  active: true,
  mode: 'chat',
  until: null,
  alertName: 'New York UTC-5',
  alertId: 7,
};

describe('cron sync create (test_cron_sync_create)', () => {
  test('New York 10:00 is 15:00 UTC and the code calls _notify_chat', () => {
    const values = planAlertCronSync({ ...base, notificationTime: 10 });
    expect(values.active).toBe(true);
    expect(values.name).toBe('Lunch: alert chat notification (New York UTC-5)');
    expect(values.code.split('\n').filter((line) => !line.trimStart().startsWith('#'))).toEqual([
      "env['lunch.alert'].browse([7])._notify_chat()",
    ]);
    expect(values.nextCall).toBe('2021-01-29 15:00:00');
  });

  test('Tokyo 08:00 is postponed to the next day', () => {
    const values = planAlertCronSync({
      ...base,
      timeZone: 'Asia/Tokyo',
      alertName: 'Tokyo UTC+9',
      alertId: 8,
      notificationTime: 8,
    });
    expect(values.nextCall).toBe('2021-01-29 23:00:00');
  });
});

describe('cron sync active (test_cron_sync_active)', () => {
  test('follows active, chat mode and the until date', () => {
    expect(planAlertCronSync({ ...base, active: false, notificationTime: 10 }).active).toBe(false);
    expect(planAlertCronSync({ ...base, mode: 'alert', notificationTime: 10 }).active).toBe(false);
    expect(planAlertCronSync({ ...base, until: '2021-01-28', notificationTime: 10 }).active).toBe(
      false,
    );
    expect(planAlertCronSync({ ...base, until: '2021-01-31', notificationTime: 10 }).active).toBe(
      true,
    );
    expect(planAlertCronSync({ ...base, until: null, notificationTime: 10 }).active).toBe(true);
  });
});

describe('cron sync nextcall (test_cron_sync_nextcall)', () => {
  test('moves with the notification time and the last call', () => {
    const oldNextCall = parseOdooDateTime(
      planAlertCronSync({ ...base, notificationTime: 10 }).nextCall,
    );

    const minusFive = planAlertCronSync({ ...base, notificationTime: 5 });
    expect(minusFive.nextCall).toBe(
      formatOdooDateTime(new Date(oldNextCall.getTime() - 5 * HOUR + DAY)),
    );

    // Simulate a cron execution: lastcall is set and nextcall already moved.
    const lastCall = new Date(oldNextCall.getTime() - 5 * HOUR);
    const plusSeven = planAlertCronSync({ ...base, lastCall, notificationTime: 12 });
    expect(plusSeven.nextCall).toBe(
      formatOdooDateTime(new Date(oldNextCall.getTime() + DAY + 2 * HOUR)),
    );

    const minusOne = planAlertCronSync({ ...base, lastCall, notificationTime: 11 });
    expect(minusOne.nextCall).toBe(
      formatOdooDateTime(new Date(oldNextCall.getTime() + DAY + HOUR)),
    );
  });
});

describe('available today', () => {
  test('until is exclusive and the weekday must be on', () => {
    const monday = '2021-02-01';
    expect(computeAlertAvailableToday({ until: null, weekdays: ALL_WEEKDAYS }, monday)).toBe(true);
    expect(computeAlertAvailableToday({ until: monday, weekdays: ALL_WEEKDAYS }, monday)).toBe(
      false,
    );
    expect(
      computeAlertAvailableToday({ until: '2021-02-02', weekdays: ALL_WEEKDAYS }, monday),
    ).toBe(true);
    expect(
      computeAlertAvailableToday(
        { until: null, weekdays: { ...ALL_WEEKDAYS, mon: false } },
        monday,
      ),
    ).toBe(false);
  });

  test('search builds the weekday/until domain and only implements in', () => {
    expect(searchAlertAvailableToday('=', [true], '2021-02-01')).toBeNull();
    expect(searchAlertAvailableToday('in', [true], '2021-02-01')).toEqual([
      '&',
      ['mon', 'in', [true]],
      '|',
      ['until', '=', false],
      ['until', '>', '2021-02-01'],
    ]);
  });
});

describe('chat notification plan', () => {
  test('an unavailable alert skips and drops an expired cron', () => {
    expect(
      planAlertChatNotification({
        availableToday: false,
        active: true,
        mode: 'chat',
        until: '2021-01-28',
        today: '2021-01-29',
        hasCron: true,
        locationIds: [],
        recipients: 'everyone',
        orders: [],
      }),
    ).toEqual({ action: 'skip', unlinkCron: true });
    expect(
      planAlertChatNotification({
        availableToday: false,
        active: true,
        mode: 'chat',
        until: null,
        today: '2021-01-29',
        hasCron: true,
        locationIds: [],
        recipients: 'everyone',
        orders: [],
      }),
    ).toEqual({ action: 'skip', unlinkCron: false });
  });

  test('an inactive or non-chat alert raises', () => {
    const plan = planAlertChatNotification({
      availableToday: true,
      active: false,
      mode: 'chat',
      until: null,
      today: '2021-01-29',
      hasCron: true,
      locationIds: [],
      recipients: 'everyone',
      orders: [],
    });
    expect(plan).toEqual({
      action: 'error',
      message: 'Cannot send a chat notification in the current state',
    });
  });

  test('selects the distinct partners of the matching orders', () => {
    const plan = planAlertChatNotification({
      availableToday: true,
      active: true,
      mode: 'chat',
      until: null,
      today: '2021-01-29',
      hasCron: true,
      locationIds: [1],
      recipients: 'everyone',
      orders: [
        { state: 'cancelled', date: '2021-01-29', locationId: 1, partnerId: 9 },
        { state: 'ordered', date: '2021-01-29', locationId: 1, partnerId: 10 },
        { state: 'sent', date: '2021-01-20', locationId: 1, partnerId: 10 },
        { state: 'ordered', date: '2021-01-29', locationId: 2, partnerId: 11 },
        { state: 'ordered', date: '2021-01-29', locationId: 1, partnerId: 12 },
      ],
    });
    expect(plan.action).toBe('notify');
    if (plan.action !== 'notify') throw new Error('expected notify');
    expect(plan.partnerIds).toEqual([10, 12]);
    expect(plan.domain).toEqual([
      '&',
      ['state', '!=', 'cancelled'],
      ['user_id.last_lunch_location_id', 'in', [1]],
    ]);
  });

  test('recipient history filters old orders', () => {
    const plan = planAlertChatNotification({
      availableToday: true,
      active: true,
      mode: 'chat',
      until: null,
      today: '2021-01-29',
      hasCron: true,
      locationIds: [],
      recipients: 'last_week',
      orders: [
        { state: 'ordered', date: '2021-01-22', locationId: null, partnerId: 10 },
        { state: 'ordered', date: '2021-01-21', locationId: null, partnerId: 11 },
        { state: 'ordered', date: '2021-01-25', locationId: null, partnerId: 10 },
      ],
    });
    if (plan.action !== 'notify') throw new Error('expected notify');
    expect(plan.partnerIds).toEqual([10]);
  });
});

describe('defaults and checks', () => {
  test('defaults follow the field declarations', () => {
    expect(computeAlertDefaults(null)).toMatchObject({
      mode: 'alert',
      recipients: 'everyone',
      notificationTime: 10,
      timeZone: 'UTC',
      active: true,
    });
    expect(computeAlertDefaults('Asia/Tokyo').timeZone).toBe('Asia/Tokyo');
  });

  test('recipient weeks map to the history windows', () => {
    expect(computeAlertRecipientWeeks('everyone')).toBeNull();
    expect(computeAlertRecipientWeeks('last_week')).toBe(1);
    expect(computeAlertRecipientWeeks('last_month')).toBe(4);
    expect(computeAlertRecipientWeeks('last_year')).toBe(52);
  });

  test('notification_time must be between 0 and 24', () => {
    expect(checkAlertNotificationTime(0)).toBeNull();
    expect(checkAlertNotificationTime(24)).toBeNull();
    expect(checkAlertNotificationTime(24.5)).toBe('Notification time must be between 0 and 24');
  });
});
