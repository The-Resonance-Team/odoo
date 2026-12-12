import { describe, expect, test } from 'bun:test';

import {
  computeDurationMinutes,
  computeMailTemplateId,
  computeOnchangeDurationInterval,
  searchDurationMinutes,
} from '../index';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_alarm.py
//   _interval_selection :11, _compute_duration_minutes :32-42,
//   _compute_mail_template_id :44-49, _search_duration_minutes :51-66,
//   _onchange_duration_interval :68-80.
// Odoo cases: test_event_notifications.py test_bus_notif :322 (30 minutes),
// test_email_alarm :413 (20 minutes) and test_email_alarm_recurrence :440
// (1 minute / 1 hour alarms), test_access_rights.py :363.

describe('computeDurationMinutes', () => {
  // _compute_duration_minutes :32-42.
  test('minutes are taken as is', () => {
    expect(computeDurationMinutes({ interval: 'minutes', duration: 30 })).toBe(30);
  });
  test('hours are 60 minutes', () => {
    expect(computeDurationMinutes({ interval: 'hours', duration: 1 })).toBe(60);
  });
  test('days are 24 hours', () => {
    expect(computeDurationMinutes({ interval: 'days', duration: 2 })).toBe(2880);
  });
  test('an unknown or empty unit is 0', () => {
    expect(computeDurationMinutes({ interval: 'weeks', duration: 2 })).toBe(0);
    expect(computeDurationMinutes({ interval: null, duration: 2 })).toBe(0);
  });
});

describe('computeMailTemplateId', () => {
  // _compute_mail_template_id :44-49.
  const defaultTemplateId = 7;
  test('an email alarm without a template gets the default one', () => {
    expect(
      computeMailTemplateId({ alarmType: 'email', mailTemplateId: null, defaultTemplateId }),
    ).toBe(7);
  });
  test('an email alarm keeps its template', () => {
    expect(
      computeMailTemplateId({ alarmType: 'email', mailTemplateId: 5, defaultTemplateId }),
    ).toBe(5);
  });
  test('a non-email alarm clears the template', () => {
    expect(
      computeMailTemplateId({ alarmType: 'notification', mailTemplateId: 5, defaultTemplateId }),
    ).toBeNull();
  });
  test('a missing default stays empty', () => {
    expect(
      computeMailTemplateId({ alarmType: 'email', mailTemplateId: null, defaultTemplateId: null }),
    ).toBeNull();
  });
});

describe('searchDurationMinutes', () => {
  // _search_duration_minutes :51-66.
  test('an empty value searches a falsy duration', () => {
    expect(searchDurationMinutes('=', 0)).toEqual([['duration', '=', null]]);
    expect(searchDurationMinutes('=', null)).toEqual([['duration', '=', null]]);
  });

  test('a value searches each unit with Odoo divisions', () => {
    expect(searchDurationMinutes('=', 60)).toEqual([
      '|',
      '|',
      '&',
      ['interval', '=', 'minutes'],
      ['duration', '=', 60],
      '&',
      ['interval', '=', 'hours'],
      ['duration', '=', 1],
      '&',
      ['interval', '=', 'days'],
      ['duration', '=', 60 / 60 / 24],
    ]);
    expect(searchDurationMinutes('>=', 120)).toContainEqual(['duration', '>=', 120 / 60 / 24]);
  });

  test('in is the OR of the equality searches', () => {
    expect(searchDurationMinutes('in', [0, 60])).toEqual([
      '|',
      ['duration', '=', null],
      '|',
      '|',
      '&',
      ['interval', '=', 'minutes'],
      ['duration', '=', 60],
      '&',
      ['interval', '=', 'hours'],
      ['duration', '=', 1],
      '&',
      ['interval', '=', 'days'],
      ['duration', '=', 60 / 60 / 24],
    ]);
  });

  test('an unsupported operator returns null like NotImplemented', () => {
    expect(searchDurationMinutes('!=', 60)).toBeNull();
    expect(searchDurationMinutes('not in', [60])).toBeNull();
  });
});

describe('computeOnchangeDurationInterval', () => {
  // _onchange_duration_interval :68-80.
  test('the name is type, duration and unit, and notify is cleared', () => {
    expect(
      computeOnchangeDurationInterval({
        interval: 'minutes',
        duration: 30,
        alarmType: 'notification',
        notifyResponsible: true,
      }),
    ).toEqual({ name: 'Notification - 30 Minutes', notifyResponsible: false });
  });

  test('the notify suffix stays for a type that cannot be notified', () => {
    expect(
      computeOnchangeDurationInterval({
        interval: 'hours',
        duration: 1,
        alarmType: 'other',
        notifyResponsible: true,
      }),
    ).toEqual({ name: ' - 1 Hours - Notify Responsible', notifyResponsible: true });
  });

  test('an empty interval leaves the unit blank', () => {
    expect(
      computeOnchangeDurationInterval({
        interval: null,
        duration: 1,
        alarmType: 'email',
        notifyResponsible: false,
      }),
    ).toEqual({ name: 'Email - 1 ', notifyResponsible: false });
  });

  test('labels can be translated by the caller', () => {
    expect(
      computeOnchangeDurationInterval({
        interval: 'days',
        duration: 2,
        alarmType: 'email',
        notifyResponsible: false,
        intervalLabels: { days: 'Jours' },
        alarmTypeLabels: { email: 'Courriel' },
      }),
    ).toEqual({ name: 'Courriel - 2 Jours', notifyResponsible: false });
  });
});
