import { describe, expect, test } from 'bun:test';

import { planSmsReminder, planSmsReminderDispatch } from '../index';

// Odoo 20 source:
// odoo-old/addons/calendar_sms/models/calendar_alarm_manager.py,
// _send_reminder :10-24. Odoo case: test_calendar_sms.py
// test_send_reminder_match_both_events :127-142.

describe('planSmsReminderDispatch (_send_reminder, :10-24)', () => {
  test('an empty grouping stops the override', () => {
    // :16-17: if not events_by_alarm: return
    expect(planSmsReminderDispatch(new Map())).toBeNull();
  });

  test('each alarm keeps its events and every event id is listed once', () => {
    // :19-23: alarm order and event order follow the dict; :19 builds the
    // deduplicated list of all event ids for the prefetch.
    const eventsByAlarm = new Map<bigint, readonly bigint[]>([
      [11n, [101n, 102n]],
      [12n, [102n, 103n]],
      [13n, [101n]],
    ]);
    expect(planSmsReminderDispatch(eventsByAlarm)).toEqual({
      allEventIds: [101n, 102n, 103n],
      alarms: [
        { alarmId: 11n, eventIds: [101n, 102n] },
        { alarmId: 12n, eventIds: [102n, 103n] },
        { alarmId: 13n, eventIds: [101n] },
      ],
    });
  });

  test('the event lists are copied, not aliased', () => {
    const eventIds = [101n];
    const eventsByAlarm = new Map<bigint, readonly bigint[]>([[11n, eventIds]]);
    const dispatch = planSmsReminderDispatch(eventsByAlarm);
    eventIds.push(102n);
    expect(dispatch?.alarms[0].eventIds).toEqual([101n]);
    expect(dispatch?.allEventIds).toEqual([101n]);
  });
});

describe('the SMS reminder of both Odoo test events (:127-142)', () => {
  // The SQL window selection (_get_events_by_alarm_to_notify) is not ported:
  // with lastcall one hour ago, the 1h alarm is due for the events starting in
  // 30 minutes and the 24h alarm for the event starting in 23h30.
  const TEMPLATE_1H = 500n;
  const TEMPLATE_24H = 501n;
  const eventsByAlarm = new Map<bigint, readonly bigint[]>([
    [100n, [10n, 11n]],
    [101n, [12n]],
  ]);
  const events = new Map([
    [
      10n,
      {
        id: 10n,
        name: 'Event in 1h',
        displayTime: 'now',
        declinedPartnerIds: [],
        mailPartners: [{ id: 1n, phoneSanitized: '+32477777777' }],
        responsiblePartnerId: null,
      },
    ],
    [
      11n,
      {
        id: 11n,
        name: 'Event in 1h',
        displayTime: 'now',
        declinedPartnerIds: [],
        mailPartners: [{ id: 3n, phoneSanitized: '+32499999999' }],
        responsiblePartnerId: null,
      },
    ],
    [
      12n,
      {
        id: 12n,
        name: 'Event in 24h',
        displayTime: 'tomorrow',
        declinedPartnerIds: [],
        mailPartners: [{ id: 2n, phoneSanitized: '+32488888888' }],
        responsiblePartnerId: null,
      },
    ],
  ]);
  const alarms = new Map([
    [100n, { id: 100n, notifyResponsible: false, smsTemplateId: TEMPLATE_1H }],
    [101n, { id: 101n, notifyResponsible: false, smsTemplateId: TEMPLATE_24H }],
  ]);

  test('three SMS with the template matching the alarm and event', () => {
    const dispatch = planSmsReminderDispatch(eventsByAlarm);
    const reminders =
      dispatch === null
        ? []
        : dispatch.alarms.flatMap((alarmDispatch) =>
            alarmDispatch.eventIds.map((eventId) =>
              planSmsReminder(events.get(eventId)!, alarms.get(alarmDispatch.alarmId)!),
            ),
          );
    expect(reminders.map((reminder) => [reminder.partnerIds, reminder.templateId])).toEqual([
      [[1n], TEMPLATE_1H],
      [[3n], TEMPLATE_1H],
      [[2n], TEMPLATE_24H],
    ]);
  });
});
