import { describe, expect, test } from 'bun:test';

import type { SmsReminderAlarm, SmsReminderEvent } from '../index';
import {
  extendTriggerAlarmTypes,
  formatSmsReminderMessage,
  NO_ATTENDEES_MESSAGE,
  planSendSmsAction,
  planSmsReminder,
} from '../index';

// Odoo 20 source: odoo-old/addons/calendar_sms/models/calendar_event.py.
// _do_sms_reminder :11-32, action_send_sms :34-49, _get_trigger_alarm_types
// :51-52. Odoo cases: test_calendar_sms.py (pinned), transcribed below.

const PARTNER_PHONE = 1n;
const PARTNER_PHONE_2 = 2n;
const PARTNER_PHONE_3 = 3n;
const PARTNER_NO_PHONE = 4n;
const RESPONSIBLE = 5n;

const TEMPLATE_1H = 500n;
const TEMPLATE_24H = 501n;

const DISPLAY_TIME = 'January 1, 2022 at 11:11 AM';

function event(overrides: Partial<SmsReminderEvent> = {}): SmsReminderEvent {
  return {
    id: 10n,
    name: 'Boostrap vs Foundation',
    displayTime: DISPLAY_TIME,
    declinedPartnerIds: [],
    mailPartners: [
      { id: PARTNER_PHONE, phoneSanitized: '+32477777777' },
      { id: PARTNER_NO_PHONE, phoneSanitized: null },
    ],
    responsiblePartnerId: null,
    ...overrides,
  };
}

function alarm(overrides: Partial<SmsReminderAlarm> = {}): SmsReminderAlarm {
  return { id: 100n, notifyResponsible: false, smsTemplateId: null, ...overrides };
}

describe('planSmsReminder (_do_sms_reminder, :11-32)', () => {
  test('only partners with a sanitized number are kept', () => {
    // test_attendees_with_number (:103-107): one partner retrieved for an
    // event with a phone partner and a no-phone partner.
    expect(planSmsReminder(event(), alarm()).partnerIds).toEqual([PARTNER_PHONE]);
  });

  test('attendees that declined the event are excluded', () => {
    // :14: attendee_ids.filtered_domain([('state', '=', 'declined')]).partner_id
    const plan = planSmsReminder(
      event({ declinedPartnerIds: [PARTNER_PHONE, PARTNER_NO_PHONE] }),
      alarm(),
    );
    expect(plan.partnerIds).toEqual([]);
  });

  test('the responsible partner is removed when the alarm does not notify them', () => {
    // :19-20: event.user_id and not alarm.notify_responsible.
    const withResponsible = event({
      mailPartners: [
        { id: PARTNER_PHONE, phoneSanitized: '+32477777777' },
        { id: RESPONSIBLE, phoneSanitized: '+32455555555' },
      ],
      responsiblePartnerId: RESPONSIBLE,
    });
    expect(planSmsReminder(withResponsible, alarm()).partnerIds).toEqual([PARTNER_PHONE]);
    expect(planSmsReminder(withResponsible, alarm({ notifyResponsible: true })).partnerIds).toEqual(
      [PARTNER_PHONE, RESPONSIBLE],
    );
  });

  test('without a responsible user no partner is removed', () => {
    const plan = planSmsReminder(
      event({
        mailPartners: [{ id: RESPONSIBLE, phoneSanitized: '+32455555555' }],
        responsiblePartnerId: null,
      }),
      alarm(),
    );
    expect(plan.partnerIds).toEqual([RESPONSIBLE]);
  });

  test('a template alarm plans the template and no fallback body', () => {
    // :21-26: _message_sms_with_template(template=..., put_in_queue=False).
    expect(planSmsReminder(event(), alarm({ smsTemplateId: TEMPLATE_1H }))).toEqual({
      eventId: 10n,
      alarmId: 100n,
      partnerIds: [PARTNER_PHONE],
      templateId: TEMPLATE_1H,
      body: null,
    });
  });

  test('the fallback body is the plain message and is never rendered', () => {
    // :27-32 and test_sms_fallback_is_not_rendered (:109-125): the event name
    // "{{ 1 + 1 }}" stays literal because _message_sms does not render it.
    const plan = planSmsReminder(event({ name: '{{ 1 + 1 }}' }), alarm());
    expect(plan.templateId).toBeNull();
    expect(plan.body).toBe('Event reminder: {{ 1 + 1 }}, January 1, 2022 at 11:11 AM.');
  });

  test('each alarm keeps its own template on the same event', () => {
    // test_send_reminder_match_both_events (:127-142): the 1h alarm sends the
    // 1h template, the 24h alarm the 24h template.
    const event1h = event({ mailPartners: [{ id: PARTNER_PHONE, phoneSanitized: 'a' }] });
    expect(planSmsReminder(event1h, alarm({ smsTemplateId: TEMPLATE_1H })).templateId).toBe(
      TEMPLATE_1H,
    );
    expect(planSmsReminder(event1h, alarm({ smsTemplateId: TEMPLATE_24H })).templateId).toBe(
      TEMPLATE_24H,
    );
  });

  test('the mail partner order is kept and duplicates collapse', () => {
    // _mail_get_partners returns a recordset: unique ids in field order.
    const plan = planSmsReminder(
      event({
        mailPartners: [
          { id: PARTNER_PHONE_3, phoneSanitized: 'c' },
          { id: PARTNER_PHONE, phoneSanitized: 'a' },
          { id: PARTNER_PHONE_3, phoneSanitized: 'c' },
        ],
      }),
      alarm(),
    );
    expect(plan.partnerIds).toEqual([PARTNER_PHONE_3, PARTNER_PHONE]);
  });

  test('an event without eligible partner still plans the message', () => {
    // Odoo still calls _message_sms with an empty partner list.
    const plan = planSmsReminder(
      event({ mailPartners: [{ id: PARTNER_NO_PHONE, phoneSanitized: null }] }),
      alarm({ smsTemplateId: TEMPLATE_1H }),
    );
    expect(plan.partnerIds).toEqual([]);
    expect(plan.templateId).toBe(TEMPLATE_1H);
  });
});

describe('formatSmsReminderMessage (:29)', () => {
  test('formats the translated fallback with the event name and display time', () => {
    expect(formatSmsReminderMessage('Meeting', 'tomorrow')).toBe(
      'Event reminder: Meeting, tomorrow.',
    );
  });
});

describe('planSendSmsAction (action_send_sms, :34-49)', () => {
  test('no attendee is the UserError message', () => {
    // :35-36: raise UserError(_("There are no attendees on these events"))
    expect(planSendSmsAction([])).toEqual({
      kind: 'error',
      message: 'There are no attendees on these events',
    });
    expect(NO_ATTENDEES_MESSAGE).toBe('There are no attendees on these events');
  });

  test('the action opens the SMS composer on the attendees in mass mode', () => {
    // :37-49, the whole returned dictionary.
    expect(planSendSmsAction([PARTNER_PHONE, PARTNER_NO_PHONE])).toEqual({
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
          default_res_ids: [1, 4],
          default_mass_keep_log: true,
        },
      },
    });
  });

  test('the context ids are copied into the plan', () => {
    const partnerIds = [PARTNER_PHONE];
    const plan = planSendSmsAction(partnerIds);
    partnerIds.push(PARTNER_PHONE_2);
    expect(plan.kind).toBe('action');
    if (plan.kind === 'action') {
      expect(plan.action.context.default_res_ids).toEqual([1]);
    }
  });
});

describe('extendTriggerAlarmTypes (_get_trigger_alarm_types, :51-52)', () => {
  test('sms is appended after the base types', () => {
    // calendar returns ['email'] (calendar_event.py:1645-1646).
    expect(extendTriggerAlarmTypes(['email'])).toEqual(['email', 'sms']);
  });

  test('the base list is not mutated', () => {
    const base = ['email', 'notification'];
    expect(extendTriggerAlarmTypes(base)).toEqual(['email', 'notification', 'sms']);
    expect(base).toEqual(['email', 'notification']);
  });
});
