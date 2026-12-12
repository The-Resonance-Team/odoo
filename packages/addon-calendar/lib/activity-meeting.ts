// Pure ports of the calendar mail.activity integration decisions.
// Source: odoo-old/addons/calendar/models/mail_activity.py (pinned
// 67611077d3ee):
//   write                              :14-33
//   action_create_calendar_event       :35-59
//   _get_activity_done_message_extra_values :77-94
// odoo-old/addons/calendar/models/mail_activity_mixin.py:
//   _compute_activity_calendar_event_id :13-21
// and odoo-old/addons/calendar/models/calendar_event.py:
//   _sync_activities                   :1608-1629
//   _get_activity_deadline_from_start   :1631-1643
// The ORM writes, searches and context propagation stay in the caller.

import type { CalendarDate } from '@odoo/addon-mail';

import { computeActivityDeadlineFromStart } from './event-attendee';
import { addDaysToNaive, calendarDateDiff, localCalendarDate } from './wall-clock';

export interface ActivityDeadlineSyncBase {
  /** `'date_deadline' in vals`. */
  readonly dateDeadlineInVals: boolean;
  /** `calendar_event_meeting_update` context key (loop protection). */
  readonly meetingUpdateGuard?: boolean;
  /** `self.calendar_event_id` is set. */
  readonly hasCalendarEvent: boolean;
  /** `activity.date_deadline`, read after the super write. */
  readonly dateDeadline: CalendarDate;
  /** `env.tz`; null or absent is treated as UTC (Odoo uses the process timezone). */
  readonly tz?: string | null;
  /** `event.start`, a naive UTC datetime. */
  readonly start: Date;
}

export type ActivityDeadlineSyncValues =
  | (ActivityDeadlineSyncBase & { readonly allday: true; readonly startDate: CalendarDate })
  | (ActivityDeadlineSyncBase & { readonly allday: false });

/**
 * `mail.activity.write` date_deadline synchronization (:14-33): when the
 * deadline changed and the event is not already being updated, the event
 * start moves by the day difference. An all-day event compares calendar dates
 * directly; a timed event reads the start in the user timezone first. Null
 * means no start write.
 */
export function planActivityDeadlineSync(values: ActivityDeadlineSyncValues): Date | null {
  if (!values.dateDeadlineInVals || values.meetingUpdateGuard || !values.hasCalendarEvent) {
    return null;
  }
  if (values.allday) {
    if (values.startDate === values.dateDeadline) {
      return null;
    }
    return addDaysToNaive(values.start, calendarDateDiff(values.startDate, values.dateDeadline));
  }
  const localDate = localCalendarDate(values.start, values.tz ?? 'UTC');
  return addDaysToNaive(values.start, calendarDateDiff(localDate, values.dateDeadline));
}

export interface ActivitySyncEvent {
  readonly isDraft: boolean;
  readonly name: string | null;
  readonly description: string | null;
  /** `event.start`, a naive UTC datetime. */
  readonly start: Date;
  readonly allday: boolean;
  /** `event.user_id.id`; null when unset. */
  readonly userId: bigint | null;
}

export interface ActivitySyncValues {
  /** The fields written on the event (`fields=values.keys()`). */
  readonly changedFields: readonly string[];
  /** `mail_activity_meeting_update` context key (loop protection). */
  readonly meetingUpdateGuard?: boolean;
  /** `env.tz`. */
  readonly tz?: string | null;
}

/**
 * `calendar.event._sync_activities` (:1608-1629): the values written on the
 * linked activities of an event, or null when nothing is written. A name or
 * draft change updates the summary (a draft is prefixed), a description
 * change the note, a start change the deadline (unless guarded) and a user
 * change the assignee. Keys keep the Odoo field names; `date_deadline` is a
 * calendar date.
 */
export function computeActivitySyncValues(
  event: ActivitySyncEvent,
  values: ActivitySyncValues,
  hasMeetingActivities = true,
): Record<string, unknown> | null {
  if (!hasMeetingActivities) {
    return null;
  }
  const changed = new Set(values.changedFields);
  const activityValues: Record<string, unknown> = {};
  if (changed.has('is_draft') || changed.has('name')) {
    if (event.isDraft && event.name) {
      activityValues.summary = `[Draft] ${event.name}`;
    } else if (event.isDraft) {
      activityValues.summary = '[Draft]';
    } else if (event.name) {
      activityValues.summary = event.name;
    }
  }
  if (changed.has('description')) {
    activityValues.note = event.description;
  }
  if (changed.has('start') && !values.meetingUpdateGuard) {
    activityValues.date_deadline = computeActivityDeadlineFromStart(
      event.start,
      event.allday,
      values.tz ?? null,
    );
  }
  if (changed.has('user_id')) {
    activityValues.user_id = event.userId;
  }
  return Object.keys(activityValues).length > 0 ? activityValues : null;
}

export interface ActivityCreateContextValues {
  readonly activityTypeId: bigint;
  /** `env.context['default_res_id']`. */
  readonly defaultResId?: bigint | null;
  /** `env.context['default_res_model']`. */
  readonly defaultResModel?: string | null;
  readonly resName: string | null;
  /** `activity.note` when not html-empty, else ''. */
  readonly description: string;
  readonly meetingActivityIds: readonly bigint[];
  /** Current user partner plus the record's customer partner. */
  readonly partnerIds: readonly bigint[];
  /** `activity.user_id.id`; null when unset. */
  readonly userId: bigint | null;
  /** `activity.date_deadline`. */
  readonly initialDate: CalendarDate;
  readonly calendarEventId: bigint | null;
  readonly origActivityIds: readonly bigint[];
}

export interface ActivityCreateContext {
  readonly default_activity_type_id: bigint;
  readonly default_res_id: bigint | null;
  readonly default_res_model: string | null;
  readonly default_name: string | null;
  readonly default_description: string;
  /** Odoo's context value is `[(6, 0, ids)]`: a list containing the command. */
  readonly default_meeting_activity_ids: readonly [readonly [6, 0, readonly bigint[]]];
  readonly default_partner_ids: readonly bigint[];
  readonly default_user_id: bigint | null;
  readonly initial_date: CalendarDate;
  readonly default_calendar_event_id: bigint | null;
  readonly orig_activity_ids: readonly bigint[];
  readonly return_to_parent_breadcrumb: true;
}

/**
 * `action_create_calendar_event` context (:45-58): the values the calendar
 * event form is opened with. Resolving the record's customer partner and the
 * `is_html_empty` check on the note stay in the caller; the action lookup and
 * opening are the caller's too.
 */
export function computeActivityCreateContext(
  values: ActivityCreateContextValues,
): ActivityCreateContext {
  return {
    default_activity_type_id: values.activityTypeId,
    default_res_id: values.defaultResId ?? null,
    default_res_model: values.defaultResModel ?? null,
    default_name: values.resName,
    default_description: values.description,
    default_meeting_activity_ids: [[6, 0, [...values.meetingActivityIds]]],
    default_partner_ids: [...values.partnerIds],
    default_user_id: values.userId,
    initial_date: values.initialDate,
    default_calendar_event_id: values.calendarEventId,
    orig_activity_ids: [...values.origActivityIds],
    return_to_parent_breadcrumb: true,
  };
}

export interface ActivityDoneMessageExtraValues {
  readonly attendee_names: string;
  readonly truncated_attendee_names: string;
}

/** English standard list pattern of babel's `format_list` (locale-dependent in Odoo). */
function formatList(items: readonly string[]): string {
  if (items.length === 0) {
    return '';
  }
  if (items.length === 1) {
    return items[0] ?? '';
  }
  if (items.length === 2) {
    return `${items[0]} and ${items[1]}`;
  }
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

/**
 * `_get_activity_done_message_extra_values` (:77-94): the attendee names of the
 * activity's event, and a truncated form (first two names plus "N others")
 * when more than three partners attend. Null is Odoo's empty dict (no
 * partners). Only the English list pattern is reproduced.
 */
export function computeActivityDoneMessageExtraValues(
  partnerNames: readonly string[],
): ActivityDoneMessageExtraValues | null {
  if (partnerNames.length === 0) {
    return null;
  }
  const attendeeNames = formatList(partnerNames);
  const attendeeCount = partnerNames.length;
  return {
    attendee_names: attendeeNames,
    truncated_attendee_names:
      attendeeCount > 3
        ? formatList([...partnerNames.slice(0, 2), `${attendeeCount - 2} others`])
        : attendeeNames,
  };
}

/**
 * `_compute_activity_calendar_event_id` (mail_activity_mixin.py:13-21): the
 * event of the next activity (the first one), false when it has none. The
 * input holds each activity's calendar_event_id in activity order.
 */
export function computeActivityCalendarEventId(
  activityEventIds: readonly (bigint | null)[],
): bigint | null {
  return activityEventIds[0] ?? null;
}
