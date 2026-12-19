import { describe, expect, test } from 'bun:test';

import type { EventMailRegistrationRow } from '../index';
import { planExecuteOnRegistrationsSms } from '../index';

// Odoo 20 source: odoo-old/addons/event_sms/models/event_mail_registration.py:
// 7-15 and odoo-old/addons/event/models/event_mail_registration.py:35-47.
// Odoo cases: event_sms/tests/test_sms_schedule.py:72-84 asserts the three
// after_sub mail registrations are all sent, and :99-106 sends the reminder to
// the three registrations.

const row = (overrides: Partial<EventMailRegistrationRow> = {}): EventMailRegistrationRow => ({
  id: 1n,
  schedulerId: 10n,
  notificationType: 'sms',
  registrationId: 100n,
  templateId: 31n,
  ...overrides,
});

describe('planExecuteOnRegistrationsSms (event_mail_registration.py:7-15)', () => {
  test('SMS rows are grouped per scheduler and sent with its template', () => {
    // :11-12 grouped('scheduler_id') then scheduler._send_sms(reg_mails.registration_id).
    const plan = planExecuteOnRegistrationsSms([
      row({ id: 1n, schedulerId: 10n, registrationId: 100n, templateId: 31n }),
      row({ id: 2n, schedulerId: 10n, registrationId: 101n, templateId: 31n }),
      row({ id: 3n, schedulerId: 11n, registrationId: 102n, templateId: 32n }),
    ]);
    expect(
      plan.smsSends.map(({ schedulerId, registrationIds }) => ({ schedulerId, registrationIds })),
    ).toEqual([
      { schedulerId: 10n, registrationIds: [100n, 101n] },
      { schedulerId: 11n, registrationIds: [102n] },
    ]);
    expect(plan.smsSends[0]?.send.context).toEqual({
      default_res_model: 'event.registration',
      default_composition_mode: 'mass',
      default_template_id: 31n,
      default_res_ids: [100n, 101n],
    });
    // :13 todo.mail_sent = True.
    expect(plan.smsMailSentIds).toEqual([1n, 2n, 3n]);
    // :15 super gets self - todo, empty here.
    expect(plan.remainingIds).toEqual([]);
  });

  test('mail rows are left for super', () => {
    // :15 super(EventMailRegistration, self - todo)._execute_on_registrations().
    const plan = planExecuteOnRegistrationsSms([
      row({ id: 1n, notificationType: 'mail' }),
      row({ id: 2n, notificationType: 'sms' }),
      row({ id: 3n, notificationType: 'mail' }),
    ]);
    expect(plan.smsMailSentIds).toEqual([2n]);
    expect(plan.remainingIds).toEqual([1n, 3n]);
  });

  test('an SMS scheduler without template sends Odoo False', () => {
    // template_ref may be empty; mail_thread.py:63 then uses False.
    const plan = planExecuteOnRegistrationsSms([row({ templateId: null })]);
    expect(plan.smsSends[0]?.send.context.default_template_id).toBe(false);
  });

  test('grouping keeps the first-seen scheduler order', () => {
    // grouped() follows the recordset order, like a Python dict.
    const plan = planExecuteOnRegistrationsSms([
      row({ id: 1n, schedulerId: 20n }),
      row({ id: 2n, schedulerId: 10n }),
      row({ id: 3n, schedulerId: 20n }),
    ]);
    expect(plan.smsSends.map((send) => send.schedulerId)).toEqual([20n, 10n]);
    expect(plan.smsSends[0]?.registrationIds).toEqual([100n, 100n]);
  });
});
