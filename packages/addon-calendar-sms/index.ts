// Public entry point: pure ports of Odoo 20 calendar_sms (Calendar - SMS).
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, recordsets, the xmlid lookups, the SMS rendering and send, the cron,
// views, data, i18n and access rules are not ported; docs/diff/calendar-sms.md
// maps every method to ported, gap or out of scope.

export type { SmsTemplateIdValues } from './lib/calendar-alarm-sms';

export {
  computeSmsTemplateId,
  DEFAULT_REMINDER_TEMPLATE_XMLID,
  SMS_ALARM_LABEL,
  SMS_ALARM_TYPE,
  SMS_TEMPLATE_DOMAIN,
} from './lib/calendar-alarm-sms';

export type {
  SendSmsActionPlan,
  SmsComposerAction,
  SmsComposerContext,
  SmsReminderAlarm,
  SmsReminderEvent,
  SmsReminderPartner,
  SmsReminderPlan,
} from './lib/event-sms-reminder';

export {
  extendTriggerAlarmTypes,
  formatSmsReminderMessage,
  NO_ATTENDEES_MESSAGE,
  planSendSmsAction,
  planSmsReminder,
} from './lib/event-sms-reminder';

export type { SmsAlarmDispatch, SmsReminderDispatch } from './lib/alarm-manager-sms';

export { planSmsReminderDispatch } from './lib/alarm-manager-sms';
