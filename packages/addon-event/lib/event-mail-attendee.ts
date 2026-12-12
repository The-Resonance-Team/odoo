// Pure ports of the attendee-based event.mail execution.
// Source: odoo-old/addons/event/models/event_mail.py (pinned 67611077d3ee)
//   _execute_attendee_based       :208-280
//   _create_missing_mail_registrations :282-291
//   _refresh_mail_count_done      :293-322
// The searches, creates, unlinks, mail sending and commits stay in the caller.

import type { Domain } from './domain';
import type { IntervalType } from './event-mail-schedule';

export interface NewAttendeeDomainInput {
  readonly eventId: number;
  /** Ids of the event.mail.registration rows already linked to these schedulers. */
  readonly schedulerMailRegistrationIds: readonly number[];
  /** `event_mail_registration_ids` context, empty when absent. */
  readonly contextRegistrationIds?: readonly number[];
}

/**
 * The new attendee domain of `_execute_attendee_based` (:235-246): confirmed
 * registrations of the event without a scheduled mail for these schedulers
 * and without a main registration, optionally restricted to the context ids.
 */
export function buildNewAttendeeDomain(input: NewAttendeeDomainInput): Domain {
  const domain: (readonly [string, string, unknown])[] = [
    ['event_id', '=', input.eventId],
    ['state', 'not in', ['cancel', 'draft']],
    ['mail_registration_ids', 'not in', input.schedulerMailRegistrationIds],
    ['main_registration_id', '=', false],
  ];
  if (input.contextRegistrationIds && input.contextRegistrationIds.length > 0) {
    domain.push(['id', 'in', input.contextRegistrationIds]);
  }
  return domain;
}

export interface MailRegistrationCreateInput {
  readonly schedulerId: number;
  readonly registrationIds: readonly number[];
  readonly batchSize: number;
}

export interface MailRegistrationCreateValues {
  readonly registrationId: number;
  readonly schedulerId: number;
}

/** `_create_missing_mail_registrations` (:282-291): the create values, batched. */
export function computeMailRegistrationCreateChunks(
  input: MailRegistrationCreateInput,
): MailRegistrationCreateValues[][] {
  const chunks: MailRegistrationCreateValues[][] = [];
  for (let index = 0; index < input.registrationIds.length; index += input.batchSize) {
    chunks.push(
      input.registrationIds
        .slice(index, index + input.batchSize)
        .map((registrationId) => ({ registrationId, schedulerId: input.schedulerId })),
    );
  }
  return chunks;
}

export interface AttendeeMailRow {
  readonly id: number;
  readonly registrationState: string;
}

export interface AttendeeMailChunk {
  /** Executed and marked sent (:274). */
  readonly validIds: number[];
  /** Draft or cancelled registrations; the rows are unlinked (:268-270). */
  readonly invalidIds: number[];
}

export interface AttendeeMailPlan {
  readonly reschedule: boolean;
  readonly chunks: AttendeeMailChunk[];
}

/**
 * `_execute_attendee_based` (:261-280): the cron limit slice, the reschedule
 * trigger and the batch split into valid and invalid mail registrations.
 */
export function planAttendeeMailChunks(
  rows: readonly AttendeeMailRow[],
  cronLimit: number,
  batchSize: number,
): AttendeeMailPlan {
  let kept = [...rows];
  const reschedule = kept.length > cronLimit;
  if (reschedule) {
    kept = kept.slice(0, cronLimit);
  }
  const chunks: AttendeeMailChunk[] = [];
  for (let index = 0; index < kept.length; index += batchSize) {
    const batch = kept.slice(index, index + batchSize);
    const valid = batch.filter(
      (row) => row.registrationState !== 'draft' && row.registrationState !== 'cancel',
    );
    const validSet = new Set(valid.map((row) => row.id));
    chunks.push({
      validIds: valid.map((row) => row.id),
      invalidIds: batch.filter((row) => !validSet.has(row.id)).map((row) => row.id),
    });
  }
  return { reschedule, chunks };
}

export interface MailSlotCount {
  readonly lastRegistrationSeen: boolean;
  readonly totalSent: number;
  /** `event_slot_id.seats_taken`. */
  readonly seatsTaken: number;
}

export interface SchedulerCount {
  readonly lastRegistrationSeen: boolean;
  readonly totalSent: number;
  /** `event_id.seats_taken`. */
  readonly seatsTaken: number;
}

export interface MailCountDoneInput {
  readonly intervalType: IntervalType;
  /** The mail slot being refreshed, or null when not in slot mode. */
  readonly mailSlot?: MailSlotCount | null;
  readonly scheduler: SchedulerCount;
  /** Counts of the scheduler's other mail slots, this one excluded. */
  readonly otherMailSlotCounts?: readonly number[];
}

export interface MailCountDoneValues {
  readonly mailCountDone: number;
  /** Null when Odoo leaves the field untouched (the after_sub branch). */
  readonly mailDone: boolean | null;
  readonly mailSlot: { readonly mailCountDone: number; readonly mailDone: boolean } | null;
}

/**
 * `_refresh_mail_count_done` (:293-322): the sent count and done flags from
 * the counts the searches return. The slot branch sums the scheduler's mail
 * slots after this one is refreshed, hence `otherMailSlotCounts`.
 */
export function computeMailCountDone(input: MailCountDoneInput): MailCountDoneValues {
  if (input.intervalType === 'after_sub') {
    return { mailCountDone: input.scheduler.totalSent, mailDone: null, mailSlot: null };
  }
  if (input.mailSlot && input.mailSlot.lastRegistrationSeen) {
    const mailSlot = {
      mailCountDone: input.mailSlot.totalSent,
      mailDone: input.mailSlot.totalSent >= input.mailSlot.seatsTaken,
    };
    const mailCountDone =
      mailSlot.mailCountDone +
      (input.otherMailSlotCounts ?? []).reduce((sum, count) => sum + count, 0);
    return {
      mailCountDone,
      mailDone: mailCountDone >= input.scheduler.seatsTaken,
      mailSlot,
    };
  }
  if (input.scheduler.lastRegistrationSeen) {
    return {
      mailCountDone: input.scheduler.totalSent,
      mailDone: input.scheduler.totalSent >= input.scheduler.seatsTaken,
      mailSlot: null,
    };
  }
  return { mailCountDone: 0, mailDone: false, mailSlot: null };
}
