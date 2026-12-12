import { describe, expect, test } from 'bun:test';

import { computeAlarmIds } from '@odoo/addon-calendar';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_event.py (pinned
// 67611077d3ee), _compute_alarm_ids :381-388. calendar ships no test for the
// default alarm compute; the cases derive from the source and
// data/calendar_data.xml (alarm_notif_1).

describe('computeAlarmIds (_compute_alarm_ids, :381-388)', () => {
  test('a new timed event links the default alarm', () => {
    expect(
      computeAlarmIds({ alarmIds: [], originAlarmIds: [], defaultAlarmId: 1, allday: false }),
    ).toEqual([1]);
  });

  test('an all-day event links no alarm', () => {
    expect(
      computeAlarmIds({ alarmIds: [], originAlarmIds: [], defaultAlarmId: 1, allday: true }),
    ).toEqual([]);
  });

  test('a missing default alarm links nothing', () => {
    expect(
      computeAlarmIds({ alarmIds: [], originAlarmIds: [], defaultAlarmId: null, allday: false }),
    ).toEqual([]);
  });

  test('a user-chosen alarm is kept', () => {
    expect(
      computeAlarmIds({ alarmIds: [5], originAlarmIds: [], defaultAlarmId: 1, allday: false }),
    ).toEqual([5]);
    expect(
      computeAlarmIds({ alarmIds: [5], originAlarmIds: [5], defaultAlarmId: 1, allday: false }),
    ).toEqual([5]);
    expect(
      computeAlarmIds({
        alarmIds: [5, 6],
        originAlarmIds: [5, 6],
        defaultAlarmId: 1,
        allday: false,
      }),
    ).toEqual([5, 6]);
  });

  test('the stored default alone is recomputed', () => {
    expect(
      computeAlarmIds({ alarmIds: [1], originAlarmIds: [1], defaultAlarmId: 1, allday: false }),
    ).toEqual([1]);
    expect(
      computeAlarmIds({ alarmIds: [1], originAlarmIds: [1], defaultAlarmId: 1, allday: true }),
    ).toEqual([]);
    // Without a default the stored alarm is not the empty recordset: kept.
    expect(
      computeAlarmIds({ alarmIds: [1], originAlarmIds: [1], defaultAlarmId: null, allday: false }),
    ).toEqual([1]);
  });
});
