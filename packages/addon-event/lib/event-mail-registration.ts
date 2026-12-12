// Pure ports of event.mail.registration.
// Source: odoo-old/addons/event/models/event_mail_registration.py (pinned
// 67611077d3ee)
//   _compute_scheduled_date    :22-28
//   execute                    :30-33
//   _execute_on_registrations  :35-47
//   _get_skip_domain           :49-56
// The searches, writes, mail sending and grouping stay in the caller.

import { addInterval, type IntervalUnit, truncateMicroseconds } from './dates';
import type { Domain } from './domain';
import type { NotificationType } from './mail-scheduler';

export interface MailRegistrationScheduledDateInput {
  /** `registration_id.create_date`; null when there is no registration. */
  readonly registrationCreateDate: Date | null;
  readonly intervalUnit: IntervalUnit;
  readonly intervalNbr: number;
}

/**
 * `_compute_scheduled_date` (:22-28): the registration creation date, to the
 * second, plus the scheduler interval (unsigned); null without registration.
 */
export function computeMailRegistrationScheduledDate(
  input: MailRegistrationScheduledDateInput,
): Date | null {
  if (!input.registrationCreateDate) {
    return null;
  }
  return addInterval(
    truncateMicroseconds(input.registrationCreateDate),
    input.intervalUnit,
    input.intervalNbr,
  );
}

/**
 * `_get_skip_domain` (:49-56): mail registrations not sent yet, with a
 * scheduled date, due at `now`.
 */
export function getSkipDomain(now: Date): Domain {
  return [
    ['mail_sent', '=', false],
    ['scheduled_date', '!=', false],
    ['scheduled_date', '<=', now],
  ];
}

/** `execute` (:30-33): the skip domain restricted to confirmed registrations. */
export function buildExecuteDomain(now: Date): Domain {
  return [...getSkipDomain(now), ['registration_id.state', 'in', ['open', 'done']]];
}

export interface MailRegistrationRow {
  readonly id: number;
  readonly schedulerId: number;
  readonly notificationType: NotificationType;
  readonly registrationId: number;
}

export interface ExecuteOnRegistrationsPlan {
  /** One send per scheduler, in first-seen order, with its registration ids. */
  readonly sends: { readonly schedulerId: number; readonly registrationIds: number[] }[];
  /** The mail registrations marked sent (:46). */
  readonly sentMailIds: number[];
}

/**
 * `_execute_on_registrations` (:35-47): mail-type rows are grouped by
 * scheduler, each group sends to its registrations, and every processed row
 * is marked sent.
 */
export function planExecuteOnRegistrations(
  rows: readonly MailRegistrationRow[],
): ExecuteOnRegistrationsPlan {
  const sends = new Map<number, number[]>();
  for (const row of rows) {
    if (row.notificationType !== 'mail') {
      continue;
    }
    const registrations = sends.get(row.schedulerId) ?? [];
    registrations.push(row.registrationId);
    sends.set(row.schedulerId, registrations);
  }
  return {
    sends: [...sends].map(([schedulerId, registrationIds]) => ({ schedulerId, registrationIds })),
    sentMailIds: rows.filter((row) => row.notificationType === 'mail').map((row) => row.id),
  };
}
