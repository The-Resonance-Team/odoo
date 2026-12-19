// Pure port of the event_sms event.mail.registration override.
// Source: odoo-old/addons/event_sms/models/event_mail_registration.py (pinned
// 67611077d3ee): _execute_on_registrations :7-15
// and odoo-old/addons/event/models/event_mail_registration.py:
//   _execute_on_registrations :35-47
// The mail_sent writes and the super() execution stay in the caller.

import type { SmsScheduleMassPlan } from '@odoo/addon-sms';

import { planEventMailSmsSend } from './event-mail-sms';
import type { EventSmsNotificationType } from './notification-type';

export interface EventMailRegistrationRow {
  readonly id: bigint;
  readonly schedulerId: bigint;
  /** scheduler_id.notification_type. */
  readonly notificationType: EventSmsNotificationType;
  readonly registrationId: bigint;
  /** scheduler_id.template_ref.id; null when unset. */
  readonly templateId: bigint | null;
}

export interface EventMailRegistrationSmsSend {
  readonly schedulerId: bigint;
  readonly registrationIds: readonly bigint[];
  /** The mass SMS composer plan for this scheduler's template. */
  readonly send: SmsScheduleMassPlan;
}

export interface ExecuteOnRegistrationsPlan {
  /** One entry per SMS scheduler, grouped in first-seen order (:11-12). */
  readonly smsSends: readonly EventMailRegistrationSmsSend[];
  /** The SMS rows marked mail_sent (:13). */
  readonly smsMailSentIds: readonly bigint[];
  /**
   * The rows super() gets (:15); feed them to addon-event's
   * `planExecuteOnRegistrations` for the mail branch.
   */
  readonly remainingIds: readonly bigint[];
}

/**
 * `_execute_on_registrations` (event_mail_registration.py:7-15): the rows whose
 * scheduler is an SMS scheduler are grouped by scheduler, each group sends its
 * scheduler template to the group's registrations (:11-12), and every SMS row
 * is marked sent (:13). super() then runs on the remaining rows (:15), which
 * the caller does with addon-event's `planExecuteOnRegistrations`; its mail
 * branch is event_mail_registration.py:35-47.
 */
export function planExecuteOnRegistrationsSms(
  rows: readonly EventMailRegistrationRow[],
): ExecuteOnRegistrationsPlan {
  const groups = new Map<bigint, { templateId: bigint | null; registrationIds: bigint[] }>();
  const smsMailSentIds: bigint[] = [];
  const remainingIds: bigint[] = [];
  for (const row of rows) {
    if (row.notificationType !== 'sms') {
      remainingIds.push(row.id);
      continue;
    }
    smsMailSentIds.push(row.id);
    const group = groups.get(row.schedulerId) ?? {
      templateId: row.templateId,
      registrationIds: [],
    };
    group.registrationIds.push(row.registrationId);
    groups.set(row.schedulerId, group);
  }
  return {
    smsSends: [...groups].map(([schedulerId, group]) => ({
      schedulerId,
      registrationIds: group.registrationIds,
      send: planEventMailSmsSend(group.registrationIds, group.templateId),
    })),
    smsMailSentIds,
    remainingIds,
  };
}
