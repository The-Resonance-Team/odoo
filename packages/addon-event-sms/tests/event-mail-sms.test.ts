import { describe, expect, test } from 'bun:test';

import { planEventBasedForRegistrations, planEventMailSmsSend } from '../index';

// Odoo 20 source: odoo-old/addons/event_sms/models/event_mail.py:15-25 and
// odoo-old/addons/sms/models/mail_thread.py:55-77. Odoo case:
// event_sms/tests/test_sms_schedule.py:61-106 sends the subscription
// confirmation and the reminder to the three registrations of the event.

describe('planEventMailSmsSend (event_mail.py:20-25)', () => {
  test('the mass composer targets the registrations with the template and keeps the log', () => {
    // mail_thread.py:60-72: res model and ids, mass mode, template id,
    // mass_force_send False and mass_keep_log True (passed again at :24).
    expect(planEventMailSmsSend([10n, 11n, 12n], 31n)).toEqual({
      context: {
        default_res_model: 'event.registration',
        default_composition_mode: 'mass',
        default_template_id: 31n,
        default_res_ids: [10n, 11n, 12n],
      },
      createValues: { mass_force_send: false, mass_keep_log: true },
    });
  });

  test('no template is Odoo False and no body is set', () => {
    // mail_thread.py:63 template.id if template else False; :66-67 sets a body
    // only when one is given and there is no template, and event_sms passes none.
    const plan = planEventMailSmsSend([10n], null);
    expect(plan.context.default_template_id).toBe(false);
    expect(plan.context).not.toHaveProperty('default_body');
  });
});

describe('planEventBasedForRegistrations (event_mail.py:15-18)', () => {
  test('an SMS scheduler plans the SMS send', () => {
    // :16-17 if notification_type == "sms": self._send_sms(registrations).
    expect(
      planEventBasedForRegistrations({
        notificationType: 'sms',
        registrationIds: [10n],
        templateId: 31n,
      }).sms,
    ).toEqual(planEventMailSmsSend([10n], 31n));
  });

  test('a mail scheduler plans no SMS', () => {
    // :18 super() then dispatches mail, which docs/diff/event.md marks out of scope.
    expect(
      planEventBasedForRegistrations({
        notificationType: 'mail',
        registrationIds: [10n],
        templateId: 31n,
      }).sms,
    ).toBeNull();
  });
});
