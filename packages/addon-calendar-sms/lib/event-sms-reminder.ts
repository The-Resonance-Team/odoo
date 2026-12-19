// Pure ports of the Odoo 20 calendar_sms extension of calendar.event.
// Source: odoo-old/addons/calendar_sms/models/calendar_event.py (pinned
// 67611077d3ee): _do_sms_reminder :11-32, action_send_sms :34-49 and
// _get_trigger_alarm_types :51-52.
// Recordsets, the SMS rendering and send and the window action stay in the
// caller; docs/diff/calendar-sms.md maps every method.

import { SMS_ALARM_TYPE } from './calendar-alarm-sms';

/** A res.partner reduced to what the reminder filter reads. */
export interface SmsReminderPartner {
  readonly id: bigint;
  /** res.partner.phone_sanitized; null or empty means no usable number. */
  readonly phoneSanitized: string | null;
}

/** One calendar.event reduced to what _do_sms_reminder reads. */
export interface SmsReminderEvent {
  readonly id: bigint;
  readonly name: string;
  /** calendar.event.display_time, already computed (a gap of addon-calendar). */
  readonly displayTime: string;
  /** `attendee_ids.filtered_domain([('state', '=', 'declined')]).partner_id` ids. */
  readonly declinedPartnerIds: readonly bigint[];
  /**
   * `_mail_get_partners()[id]`, in order: the ids of partner_id then
   * partner_ids, each partner once (addon-mail's helper).
   */
  readonly mailPartners: readonly SmsReminderPartner[];
  /** `user_id.partner_id` id; null when the event has no responsible user. */
  readonly responsiblePartnerId: bigint | null;
}

/** One calendar.alarm of type sms, reduced to what _do_sms_reminder reads. */
export interface SmsReminderAlarm {
  readonly id: bigint;
  readonly notifyResponsible: boolean;
  /** sms_template_id id; null when empty. */
  readonly smsTemplateId: bigint | null;
}

/** The decision for one (event, alarm) pair of the _do_sms_reminder loop. */
export interface SmsReminderPlan {
  readonly eventId: bigint;
  readonly alarmId: bigint;
  /** `partners.ids`, in order; an empty list still posts the message in Odoo. */
  readonly partnerIds: readonly bigint[];
  /** The template whose body is rendered, or null for the verbatim fallback. */
  readonly templateId: bigint | null;
  /** The fallback body; null when a template is used. It is never rendered. */
  readonly body: string | null;
}

/**
 * The English fallback message (:29):
 * `_("Event reminder: %(name)s, %(time)s.", name=event.name, time=event.display_time)`.
 * It is posted as plain text: unlike the template branch it goes through
 * `_message_sms`, not `_message_sms_with_template`, so an inline-template
 * expression in the name stays literal (test_sms_fallback_is_not_rendered).
 */
export function formatSmsReminderMessage(name: string, time: string): string {
  return `Event reminder: ${name}, ${time}.`;
}

/**
 * The recipients of one reminder (:14-20): the event's mail partners that have
 * a sanitized number and did not decline, minus the responsible partner
 * unless the alarm notifies them. A recordset holds a partner once and keeps
 * order, so duplicate rows collapse and the input order is kept.
 */
function selectPartnerIds(event: SmsReminderEvent, notifyResponsible: boolean): bigint[] {
  const declined = new Set(event.declinedPartnerIds);
  const seen = new Set<bigint>();
  const partnerIds: bigint[] = [];
  for (const partner of event.mailPartners) {
    if (seen.has(partner.id) || !partner.phoneSanitized || declined.has(partner.id)) {
      continue;
    }
    seen.add(partner.id);
    partnerIds.push(partner.id);
  }
  if (event.responsiblePartnerId !== null && !notifyResponsible) {
    return partnerIds.filter((partnerId) => partnerId !== event.responsiblePartnerId);
  }
  return partnerIds;
}

/**
 * The body of `_do_sms_reminder` for one event and one alarm (:13-32): the
 * filtered partner ids, then the template branch (:21-26) or the fallback
 * message (:27-32). Both are sent with `put_in_queue=False`, part of the send
 * that stays in the caller.
 */
export function planSmsReminder(event: SmsReminderEvent, alarm: SmsReminderAlarm): SmsReminderPlan {
  const partnerIds = selectPartnerIds(event, alarm.notifyResponsible);
  if (alarm.smsTemplateId) {
    return {
      eventId: event.id,
      alarmId: alarm.id,
      partnerIds,
      templateId: alarm.smsTemplateId,
      body: null,
    };
  }
  return {
    eventId: event.id,
    alarmId: alarm.id,
    partnerIds,
    templateId: null,
    body: formatSmsReminderMessage(event.name, event.displayTime),
  };
}

/** The UserError message of action_send_sms (:36), English. */
export const NO_ATTENDEES_MESSAGE = 'There are no attendees on these events';

/** The sms.composer context action_send_sms builds (:43-48). */
export interface SmsComposerContext {
  readonly default_composition_mode: 'mass';
  readonly default_res_model: 'res.partner';
  /** The JSON-facing list the composer stores in res_ids, so plain numbers. */
  readonly default_res_ids: readonly number[];
  readonly default_mass_keep_log: true;
}

/** The ir.actions.act_window dictionary action_send_sms returns (:37-49). */
export interface SmsComposerAction {
  readonly type: 'ir.actions.act_window';
  readonly name: 'Send SMS';
  readonly res_model: 'sms.composer';
  readonly view_mode: 'form';
  readonly target: 'new';
  readonly context: SmsComposerContext;
}

/**
 * action_send_sms (:34-49): no attendee is a UserError, modelled as the error
 * branch instead of a raise; otherwise the SMS composer form action, in mass
 * mode on the event's partners with the log kept.
 */
export type SendSmsActionPlan =
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'action'; readonly action: SmsComposerAction };

/**
 * `action_send_sms` (:34-49): the guard (:35-36) and the action (:37-49). The
 * composer is opened on res.partner, not on the event, with the attendee ids.
 */
export function planSendSmsAction(partnerIds: readonly bigint[]): SendSmsActionPlan {
  if (partnerIds.length === 0) {
    return { kind: 'error', message: NO_ATTENDEES_MESSAGE };
  }
  return {
    kind: 'action',
    action: {
      type: 'ir.actions.act_window',
      name: 'Send SMS',
      res_model: 'sms.composer',
      view_mode: 'form',
      target: 'new',
      context: {
        default_composition_mode: 'mass',
        default_res_model: 'res.partner',
        default_res_ids: partnerIds.map((partnerId) => Number(partnerId)),
        default_mass_keep_log: true,
      },
    },
  };
}

/**
 * `_get_trigger_alarm_types` (:51-52): the base types plus sms, so SMS alarms
 * also schedule cron triggers in _setup_alarms.
 */
export function extendTriggerAlarmTypes(base: readonly string[]): string[] {
  return [...base, SMS_ALARM_TYPE];
}
