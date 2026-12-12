// Pure ports of the event.mail scheduling computes and decisions.
// Source: odoo-old/addons/event/models/event_mail.py (pinned 67611077d3ee)
//   _compute_scheduled_date :72-85
//   _compute_mail_state     :88-103
//   execute                 :110-125
//   _execute_event_based    :127-172
//   _execute_slot_based     :185-206
// The cron trigger, the searches, the writes and the commits stay in the
// caller; docs/diff/event.md maps every method.

import type { Domain } from './domain';
import { addInterval, type IntervalUnit, truncateMicroseconds } from './dates';

export type IntervalType =
  | 'after_sub'
  | 'before_event'
  | 'after_event_start'
  | 'after_event'
  | 'before_event_end';

export type MailState = 'running' | 'scheduled' | 'sent' | 'error' | 'cancelled';

export interface ScheduledDateInput {
  readonly intervalType: IntervalType;
  readonly intervalUnit: IntervalUnit;
  readonly intervalNbr: number;
  /** `event_id.create_date`, for after_sub. */
  readonly createDate: Date | null;
  /** `event_id.date_begin`; null for Odoo's False. */
  readonly dateBegin: Date | null;
  /** `event_id.date_end`; null for Odoo's False. */
  readonly dateEnd: Date | null;
}

/**
 * `_compute_scheduled_date` (:72-81): the event date the interval type reads,
 * truncated to the second, shifted by the signed interval. Null when that
 * date is missing. The cron `_trigger` of :83-85 is the caller's.
 */
export function computeScheduledDate(input: ScheduledDateInput): Date | null {
  let date: Date | null;
  let sign: number;
  if (input.intervalType === 'after_sub') {
    date = input.createDate;
    sign = 1;
  } else if (input.intervalType === 'before_event' || input.intervalType === 'after_event_start') {
    date = input.dateBegin;
    sign = input.intervalType === 'before_event' ? -1 : 1;
  } else {
    date = input.dateEnd;
    sign = input.intervalType === 'after_event' ? 1 : -1;
  }
  if (!date) {
    return null;
  }
  return addInterval(truncateMicroseconds(date), input.intervalUnit, sign * input.intervalNbr);
}

export interface MailStateInput {
  readonly errorDatetime: Date | null;
  readonly mailDone: boolean;
  /** `event_id.kanban_state`. */
  readonly eventKanbanState: string;
  readonly intervalType: IntervalType;
}

/** `_compute_mail_state` (:88-103): error, cancelled, running, sent or scheduled. */
export function computeMailState(input: MailStateInput): MailState {
  if (input.errorDatetime) {
    return 'error';
  }
  if (!input.mailDone && input.eventKanbanState === 'cancel') {
    return 'cancelled';
  }
  if (input.intervalType === 'after_sub') {
    return 'running';
  }
  return input.mailDone ? 'sent' : 'scheduled';
}

export type ExecuteAction = 'attendee' | 'slot' | 'event' | 'skip';

export interface ExecuteScheduler {
  readonly id: number;
  readonly intervalType: IntervalType;
  readonly mailDone: boolean;
  /** Null for Odoo's False; the port compares it as 0 (:122). */
  readonly scheduledDate: Date | null;
  readonly eventIsMultiSlots: boolean;
  readonly eventDateEnd: Date | null;
}

export interface ExecutePlan {
  readonly id: number;
  readonly action: ExecuteAction;
}

/**
 * The port compares a null datetime as 0, before every real date. Odoo's
 * `False <= datetime` raises TypeError in Python; `schedule_communications`
 * filters a false scheduled date, so the port's choice is unreachable there.
 */
function timeOrZero(value: Date | null): number {
  return value ? value.getTime() : 0;
}

/**
 * `execute` (:110-125) per scheduler, after `_filter_template_ref`:
 * after_sub runs attendee-based, multi-slot events run slot-based, and the
 * other ones run event-based only when due and not past a start-based event.
 * The `error_datetime = False` reset of :124 is the caller's write.
 */
export function planExecute(schedulers: readonly ExecuteScheduler[], now: Date): ExecutePlan[] {
  const plans: ExecutePlan[] = [];
  for (const scheduler of schedulers) {
    if (scheduler.intervalType === 'after_sub') {
      plans.push({ id: scheduler.id, action: 'attendee' });
    } else if (scheduler.eventIsMultiSlots) {
      plans.push({ id: scheduler.id, action: 'slot' });
    } else if (scheduler.mailDone) {
      plans.push({ id: scheduler.id, action: 'skip' });
    } else {
      const due = timeOrZero(scheduler.scheduledDate) <= now.getTime();
      const startBased =
        scheduler.intervalType === 'before_event' || scheduler.intervalType === 'after_event_start';
      const eventOver = startBased && timeOrZero(scheduler.eventDateEnd) <= now.getTime();
      plans.push({ id: scheduler.id, action: due && !eventOver ? 'event' : 'skip' });
    }
  }
  return plans;
}

export interface EventBasedDomainInput {
  readonly eventId: number;
  /** `mail_slot.event_slot_id` when executing for one slot. */
  readonly eventSlotId?: number | null;
  /**
   * `self.last_registration_id` of the event.mail, not of the mail slot:
   * Odoo reads the scheduler's field even in slot mode (:150-151).
   */
  readonly schedulerLastRegistrationId?: number | null;
}

/** The registration domain of `_execute_event_based` (:144-151). */
export function buildEventBasedRegistrationDomain(input: EventBasedDomainInput): Domain {
  const domain: (readonly [string, string, unknown])[] = [
    ['event_id', '=', input.eventId],
    ['state', 'not in', ['draft', 'cancel']],
  ];
  if (input.eventSlotId != null) {
    domain.push(['event_slot_id', '=', input.eventSlotId]);
  }
  if (input.schedulerLastRegistrationId != null) {
    domain.push(['id', '>', input.schedulerLastRegistrationId]);
  }
  return domain;
}

export interface EventBasedExecutionInput {
  /** The registrations matching the domain, ordered by id ascending. */
  readonly registrationIds: readonly number[];
  readonly cronLimit: number;
  readonly batchSize: number;
}

export interface EventBasedExecutionPlan {
  /** No registration: the scheduler is marked done (:154-157). */
  readonly done: boolean;
  /** More than the cron limit: the cron is triggered again (:159-162). */
  readonly reschedule: boolean;
  /** Batches to contact, in order; each updates the last registration (:164-166). */
  readonly chunks: number[][];
  readonly lastRegistrationId: number | null;
}

/** `_execute_event_based` (:152-172): the search limit, reschedule and batching. */
export function planEventBasedExecution(input: EventBasedExecutionInput): EventBasedExecutionPlan {
  if (input.registrationIds.length === 0) {
    return { done: true, reschedule: false, chunks: [], lastRegistrationId: null };
  }
  let kept = [...input.registrationIds];
  const reschedule = kept.length > input.cronLimit;
  if (reschedule) {
    kept = kept.slice(0, input.cronLimit);
  }
  const chunks: number[][] = [];
  for (let index = 0; index < kept.length; index += input.batchSize) {
    chunks.push(kept.slice(index, index + input.batchSize));
  }
  return {
    done: false,
    reschedule,
    chunks,
    lastRegistrationId: kept[kept.length - 1] ?? null,
  };
}

export interface MailSlotRow {
  readonly id: number;
  readonly eventSlotId: number;
  readonly mailDone: boolean;
  readonly scheduledDate: Date | null;
  readonly eventSlotEndDatetime: Date | null;
}

export interface SlotBasedExecutionInput {
  readonly eventSlotIds: readonly number[];
  readonly mailSlots: readonly MailSlotRow[];
  readonly intervalType: IntervalType;
  readonly now: Date;
}

export interface SlotBasedExecutionPlan {
  /** Slots without a mail.slot row, in event order; the caller creates them (:190-196). */
  readonly missingSlotIds: number[];
  /** Mail slots to execute, in row order (:198-206). */
  readonly runMailSlotIds: number[];
}

/** `_execute_slot_based` (:185-206): missing mail slots and the ones due to run. */
export function planSlotBasedExecution(input: SlotBasedExecutionInput): SlotBasedExecutionPlan {
  const existing = new Set(input.mailSlots.map((slot) => slot.eventSlotId));
  const missingSlotIds = input.eventSlotIds.filter((id) => !existing.has(id));
  const startBased =
    input.intervalType === 'before_event' || input.intervalType === 'after_event_start';
  const runMailSlotIds: number[] = [];
  for (const mailSlot of input.mailSlots) {
    if (mailSlot.mailDone) {
      continue;
    }
    if (timeOrZero(mailSlot.scheduledDate) > input.now.getTime()) {
      continue;
    }
    if (startBased && timeOrZero(mailSlot.eventSlotEndDatetime) <= input.now.getTime()) {
      continue;
    }
    runMailSlotIds.push(mailSlot.id);
  }
  return { missingSlotIds, runMailSlotIds };
}
