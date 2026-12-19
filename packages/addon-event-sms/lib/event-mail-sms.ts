// Pure ports of the event_sms SMS sending on event.mail.
// Source: odoo-old/addons/event_sms/models/event_mail.py (pinned 67611077d3ee)
//   _execute_event_based_for_registrations :15-18
//   _send_sms                            :20-25
// and odoo-old/addons/sms/models/mail_thread.py
//   _message_sms_schedule_mass           :55-77
// The composer create and the SMS send stay in the caller.

import { planSmsScheduleMass, type SmsScheduleMassPlan } from '@odoo/addon-sms';

import type { EventSmsNotificationType } from './notification-type';

/**
 * `_send_sms` (event_mail.py:20-25):
 * `registrations._message_sms_schedule_mass(template=self.template_ref,
 * mass_keep_log=True)`. `_message_sms_schedule_mass` is addon-sms's
 * `planSmsScheduleMass` (mail_thread.py:55-77): the composer context names
 * event.registration and the registration ids, carries the template id and
 * keeps the log. The composer create and `_action_send_sms` are the caller's.
 */
export function planEventMailSmsSend(
  registrationIds: readonly bigint[],
  templateId: bigint | null,
): SmsScheduleMassPlan {
  return planSmsScheduleMass({
    resModel: 'event.registration',
    resIds: registrationIds,
    templateId,
    composerValues: { mass_keep_log: true },
  });
}

export interface EventBasedForRegistrationsInput {
  readonly notificationType: EventSmsNotificationType;
  readonly registrationIds: readonly bigint[];
  /** `self.template_ref.id`; null when the scheduler has no template. */
  readonly templateId: bigint | null;
}

export interface EventBasedForRegistrationsPlan {
  /** The SMS composer plan; null for a mail scheduler. */
  readonly sms: SmsScheduleMassPlan | null;
}

/**
 * `_execute_event_based_for_registrations` (event_mail.py:15-18): an SMS
 * scheduler sends its SMS first, then super() runs. The mail dispatch of
 * super() is already out of scope in docs/diff/event.md; this plan returns the
 * SMS half and leaves the mail half to the caller.
 */
export function planEventBasedForRegistrations(
  input: EventBasedForRegistrationsInput,
): EventBasedForRegistrationsPlan {
  return {
    sms:
      input.notificationType === 'sms'
        ? planEventMailSmsSend(input.registrationIds, input.templateId)
        : null,
  };
}
