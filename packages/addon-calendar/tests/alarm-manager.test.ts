import { describe, expect, test } from 'bun:test';

import type { AlarmCheckInput } from '../index';
import {
  checkAlarmsForOneDate,
  computeNotificationReminder,
  formatNotificationMessage,
} from '../index';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_alarm_manager.py
//   do_check_alarm_for_one_date :93-124, do_notif_reminder :217-232,
//   _format_notification_message :244-267.
// Odoo cases: test_event_notifications.py test_bus_notif :322 (now 2019-10-25
// 08:00, event 08:50-08:55, 30 minute alarm, notify_at 08:20, timer 20*60).

const at = (value: string): Date => new Date(value);
const NOW = at('2019-10-25T08:00:00Z');

function checkInput(overrides: Partial<AlarmCheckInput>): AlarmCheckInput {
  return {
    oneDate: at('2019-10-25T08:50:00Z'),
    event: {
      id: 9,
      alarms: [{ id: 1, alarmType: 'notification', durationMinutes: 30 }],
    },
    eventMaxDelta: 30,
    inTheNextXSeconds: 86_400,
    alarmType: 'notification',
    after: NOW,
    missing: false,
    now: NOW,
    ...overrides,
  };
}

describe('checkAlarmsForOneDate', () => {
  // do_check_alarm_for_one_date :93-124.
  test('an alarm inside the window is due 30 minutes before the occurrence', () => {
    expect(checkAlarmsForOneDate(checkInput({}))).toEqual([
      { alarmId: 1, eventId: 9, notifyAt: at('2019-10-25T08:20:00Z') },
    ]);
  });

  test('an occurrence beyond the future window is skipped', () => {
    // initial past = one_date; future = now + 1h is before 2019-10-27 08:00.
    expect(
      checkAlarmsForOneDate(
        checkInput({ oneDate: at('2019-10-27T08:00:00Z'), inTheNextXSeconds: 3600 }),
      ),
    ).toEqual([]);
  });

  test('an alarm whose offset is beyond the future window is skipped', () => {
    // missing=True widens the initial past to one_date - event_maxdelta (now);
    // the 30 minute alarm is still past the 30 minute future limit.
    const result = checkAlarmsForOneDate(
      checkInput({
        oneDate: at('2019-10-25T10:00:00Z'),
        inTheNextXSeconds: 1800,
        missing: true,
        eventMaxDelta: 120,
        after: null,
        event: {
          id: 9,
          alarms: [
            { id: 1, alarmType: 'notification', durationMinutes: 30 },
            { id: 2, alarmType: 'notification', durationMinutes: 120 },
          ],
        },
      }),
    );
    expect(result).toEqual([{ alarmId: 2, eventId: 9, notifyAt: NOW }]);
  });

  test('an alarm of another type is ignored', () => {
    expect(
      checkAlarmsForOneDate(
        checkInput({
          event: { id: 9, alarms: [{ id: 1, alarmType: 'email', durationMinutes: 30 }] },
        }),
      ),
    ).toEqual([]);
  });

  test('an alarm at or before the last ack is ignored', () => {
    // past is one_date - missing * duration: with missing the ack filters.
    expect(
      checkAlarmsForOneDate(checkInput({ missing: true, after: at('2019-10-25T08:30:00Z') })),
    ).toEqual([]);
    expect(
      checkAlarmsForOneDate(checkInput({ missing: true, after: at('2019-10-25T08:10:00Z') })),
    ).toEqual([{ alarmId: 1, eventId: 9, notifyAt: at('2019-10-25T08:20:00Z') }]);
  });

  test('missing widens the past window', () => {
    const input = {
      oneDate: at('2019-10-25T10:00:00Z'),
      inTheNextXSeconds: 3600,
      eventMaxDelta: 120,
      event: { id: 9, alarms: [{ id: 1, alarmType: 'notification', durationMinutes: 120 }] },
    };
    expect(checkAlarmsForOneDate(checkInput({ ...input, missing: false, after: null }))).toEqual(
      [],
    );
    expect(checkAlarmsForOneDate(checkInput({ ...input, missing: true, after: null }))).toEqual([
      { alarmId: 1, eventId: 9, notifyAt: NOW },
    ]);
  });
});

describe('formatNotificationMessage', () => {
  // _format_notification_message :244-267.
  const base = {
    isEventToday: true,
    dateStart: 'October 25',
    timeStart: '08:50 AM',
    dateStop: 'October 25',
    timeStop: '08:55 AM',
    durationHours: 5 / 60,
    location: null,
    body: null,
  };

  test('today with the same start and stop date shows only times', () => {
    // test_bus_notif :322 expects <br/>time - time<br/>Online<br/>.
    expect(formatNotificationMessage(base)).toBe('<br/>08:50 AM - 08:55 AM<br/>Online<br/>');
  });

  test('today crossing midnight adds the stop date', () => {
    expect(
      formatNotificationMessage({
        ...base,
        dateStop: 'October 26',
        timeStart: '11:00 PM',
        timeStop: '12:30 AM',
      }),
    ).toBe('<br/>11:00 PM - October 26, 12:30 AM<br/>Online<br/>');
  });

  test('another day under 24 hours shows the start date once', () => {
    expect(formatNotificationMessage({ ...base, isEventToday: false })).toBe(
      '<br/>October 25, 08:50 AM - 08:55 AM<br/>Online<br/>',
    );
  });

  test('another day of 24 hours or more shows both dates', () => {
    expect(formatNotificationMessage({ ...base, isEventToday: false, durationHours: 25 })).toBe(
      '<br/>October 25, 08:50 AM - October 25, 08:55 AM<br/>Online<br/>',
    );
  });

  test('location and body are included when set', () => {
    expect(formatNotificationMessage({ ...base, location: 'Room 1', body: 'Bring notes' })).toBe(
      '<br/>08:50 AM - 08:55 AM<br/>Room 1<br/>Bring notes',
    );
  });
});

describe('computeNotificationReminder', () => {
  // do_notif_reminder :217-232.
  const alert = { alarmId: 1, eventId: 2, notifyAt: at('2019-10-25T08:20:00Z') };

  test('a notification alarm yields the bus payload', () => {
    expect(
      computeNotificationReminder({
        alert,
        alarmType: 'notification',
        eventTitle: "Doom's day",
        message: 'msg',
        now: NOW,
      }),
    ).toEqual({
      alarmId: 1,
      eventId: 2,
      title: "Doom's day",
      message: 'msg',
      timer: 20 * 60,
      notifyAt: '2019-10-25 08:20:00',
    });
  });

  test('any other alarm type yields nothing', () => {
    expect(
      computeNotificationReminder({
        alert,
        alarmType: 'email',
        eventTitle: "Doom's day",
        message: 'msg',
        now: NOW,
      }),
    ).toBeNull();
  });

  test('a past alarm has a negative timer, as Python timedelta does', () => {
    expect(
      computeNotificationReminder({
        alert: { ...alert, notifyAt: at('2019-10-25T07:59:30Z') },
        alarmType: 'notification',
        eventTitle: 'x',
        message: '',
        now: NOW,
      })?.timer,
    ).toBe(-30);
  });
});
