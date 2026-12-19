import { describe, expect, test } from 'bun:test';

import {
  computeSmsTemplateId,
  DEFAULT_REMINDER_TEMPLATE_XMLID,
  SMS_ALARM_LABEL,
  SMS_ALARM_TYPE,
  SMS_TEMPLATE_DOMAIN,
} from '../index';

// Odoo 20 source: odoo-old/addons/calendar_sms/models/calendar_alarm.py.
// Fields :10-17, _compute_sms_template_id :19-25.
// calendar_sms ships no isolated test of the compute; its event test exercises
// the template through the reminder (test_calendar_sms.py:88-101, :127-142).
// Expected values are transcribed from the source.

const DEFAULT_TEMPLATE = 42n;

describe('computeSmsTemplateId (_compute_sms_template_id, :19-25)', () => {
  test('an SMS alarm without a template gets the default reminder template', () => {
    // :22-23: alarm_type == 'sms' and not sms_template_id.
    expect(
      computeSmsTemplateId({
        alarmType: 'sms',
        smsTemplateId: null,
        defaultTemplateId: DEFAULT_TEMPLATE,
      }),
    ).toBe(DEFAULT_TEMPLATE);
  });

  test('an SMS alarm that already has a template keeps it', () => {
    // :22 is false (template set) and :24 is false (sms with a template).
    expect(
      computeSmsTemplateId({
        alarmType: 'sms',
        smsTemplateId: 7n,
        defaultTemplateId: DEFAULT_TEMPLATE,
      }),
    ).toBe(7n);
  });

  test('a non-SMS alarm clears the template', () => {
    // :24: alarm_type != 'sms', whatever the template.
    expect(
      computeSmsTemplateId({
        alarmType: 'email',
        smsTemplateId: 7n,
        defaultTemplateId: DEFAULT_TEMPLATE,
      }),
    ).toBeNull();
    expect(
      computeSmsTemplateId({
        alarmType: 'notification',
        smsTemplateId: null,
        defaultTemplateId: DEFAULT_TEMPLATE,
      }),
    ).toBeNull();
  });

  test('an SMS alarm without a resolved default stays empty', () => {
    // The xmlid lookup is an input; a missing record gives no id.
    expect(
      computeSmsTemplateId({
        alarmType: 'sms',
        smsTemplateId: null,
        defaultTemplateId: null,
      }),
    ).toBeNull();
  });

  test('an empty alarm type is treated as a non-SMS alarm', () => {
    expect(
      computeSmsTemplateId({
        alarmType: null,
        smsTemplateId: null,
        defaultTemplateId: DEFAULT_TEMPLATE,
      }),
    ).toBeNull();
  });
});

describe('the calendar.alarm SMS field declarations (:10-17)', () => {
  test('the selection entry is sms / SMS', () => {
    expect(SMS_ALARM_TYPE).toBe('sms');
    expect(SMS_ALARM_LABEL).toBe('SMS');
  });

  test('the SMS template domain only allows calendar.event templates', () => {
    // :15: domain=[('model', 'in', ['calendar.event'])]
    expect(SMS_TEMPLATE_DOMAIN).toEqual([['model', 'in', ['calendar.event']]]);
  });

  test('the default template is the data record xmlid', () => {
    // data/sms_data.xml:4-10 defines this record.
    expect(DEFAULT_REMINDER_TEMPLATE_XMLID).toBe(
      'calendar_sms.sms_template_data_calendar_reminder',
    );
  });
});
