// Pure ports of the Odoo 20 calendar_sms extension of calendar.alarm.
// Source: odoo-old/addons/calendar_sms/models/calendar_alarm.py (pinned
// 67611077d3ee): fields :10-17 and _compute_sms_template_id :19-25.
// Recordsets, the xmlid lookup, stores and selection ondelete stay in the
// caller; docs/diff/calendar-sms.md maps every method.

import type { Domain } from '@odoo/addon-sms';

/** The `sms` entry added to the alarm_type selection (:10-12). */
export const SMS_ALARM_TYPE = 'sms';

/** Its English label (:11); the translated label is the caller's. */
export const SMS_ALARM_LABEL = 'SMS';

/**
 * The sms_template_id domain (:15): only SMS templates of calendar events are
 * selectable.
 */
export const SMS_TEMPLATE_DOMAIN: Domain = [['model', 'in', ['calendar.event']]];

/**
 * The xmlid the compute resolves to an id (:23), defined by the data record in
 * data/sms_data.xml. The lookup itself is the caller's.
 */
export const DEFAULT_REMINDER_TEMPLATE_XMLID = 'calendar_sms.sms_template_data_calendar_reminder';

export interface SmsTemplateIdValues {
  readonly alarmType: string | null;
  /** The current sms_template_id; null is Odoo's empty many2one. */
  readonly smsTemplateId: bigint | null;
  /** `_xmlid_to_res_id(DEFAULT_REMINDER_TEMPLATE_XMLID)`; null when missing. */
  readonly defaultTemplateId: bigint | null;
}

/**
 * `_compute_sms_template_id` (:19-25): an SMS alarm without a template gets
 * the default reminder template; any other alarm type clears the template,
 * and so does an SMS alarm that still has none; an SMS alarm that already has
 * one keeps it.
 */
export function computeSmsTemplateId(values: SmsTemplateIdValues): bigint | null {
  if (values.alarmType === SMS_ALARM_TYPE && !values.smsTemplateId) {
    return values.defaultTemplateId || null;
  }
  if (values.alarmType !== SMS_ALARM_TYPE || !values.smsTemplateId) {
    return null;
  }
  return values.smsTemplateId;
}
