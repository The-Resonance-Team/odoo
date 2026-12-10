// Pure ports of mail.activity field computes that only decide values.
// Source: odoo-old/addons/mail/models/mail_activity.py
//   _compute_date_done     :171-176
//   _compute_res_name      :179-184
//   _compute_can_write     :251-255
//   _compute_date_deadline :257-263
//   _compute_note          :265-268
//   _compute_summary       :270-275
//   _compute_user_id       :278-284
//   _compute_role_id       :286-290
//   _compute_display_name  :597-601
// Recordsets, access checks, ORM context and DML stay in the caller.

import { type CalendarDate, utcCalendarDate } from './calendar-date';

export interface DateDoneInput {
  readonly active: boolean;
  /** Existing `date_done`; the earliest archive date is kept. */
  readonly dateDone: CalendarDate | null;
  /** The instant standing in for `fields.Datetime.now()`. */
  readonly now: Date;
}

/**
 * `_compute_date_done` (mail_activity.py:171-176): an active activity has no
 * done date; an archived one keeps its existing date or gets today's UTC date
 * (Odoo assigns `fields.Datetime.now()` to a Date field).
 */
export function computeDateDone(input: DateDoneInput): CalendarDate | null {
  if (input.active) {
    return null;
  }
  if (input.dateDone) {
    return input.dateDone;
  }
  return utcCalendarDate(input.now);
}

export interface ResNameInput {
  readonly resModel: string | null;
  readonly resId: number | null;
  /** `display_name` of the related record, resolved by the caller. */
  readonly recordDisplayName?: string | null;
}

/**
 * `_compute_res_name` (mail_activity.py:179-184): an activity without both a
 * model and an id has no document name; otherwise it is the related record's
 * display name.
 */
export function computeResName(input: ResNameInput): string | null {
  if (!input.resModel || !input.resId) {
    return null;
  }
  return input.recordDisplayName ?? null;
}

export interface CanWriteInput {
  readonly id: number;
  /** Ids of `self._filtered_access('write')`. */
  readonly writableIds: ReadonlySet<number>;
}

/**
 * `_compute_can_write` (mail_activity.py:251-255): the flag is true exactly
 * for the records the access layer allows to write.
 */
export function computeCanWrite(input: CanWriteInput): boolean {
  return input.writableIds.has(input.id);
}

export interface DateDeadlineInput {
  readonly dateDeadline: CalendarDate | null;
  /** `activity_type_id.delay_count`; a nonzero count makes the type win. */
  readonly activityTypeDelayCount: number;
  /** `activity_type_id._get_date_deadline()`, see getDateDeadline. */
  readonly activityTypeDeadline: CalendarDate;
  /** `fields.Date.context_today(activity)`. */
  readonly today: CalendarDate;
}

/**
 * `_compute_date_deadline` (mail_activity.py:257-263): a type with a delay
 * sets the deadline; otherwise an unset deadline becomes today.
 */
export function computeDateDeadline(input: DateDeadlineInput): CalendarDate {
  if (input.activityTypeDelayCount) {
    return input.activityTypeDeadline;
  }
  return input.dateDeadline ?? input.today;
}

export interface NoteInput {
  readonly note: string | null;
  /** `activity_type_id.default_note`. */
  readonly defaultNote: string | null;
}

/**
 * `_compute_note` (mail_activity.py:265-268): the type's default note wins and
 * the current note is kept otherwise.
 */
export function computeNote(input: NoteInput): string | null {
  return input.defaultNote || input.note;
}

export interface SummaryInput {
  readonly summary: string | null;
  /** `activity_type_id.summary`. */
  readonly typeSummary: string | null;
  /** `activity_type_id.name`, required in Odoo. */
  readonly typeName: string;
}

/**
 * `_compute_summary` (mail_activity.py:270-275): the type summary wins, then
 * the current summary, then the type name.
 */
export function computeSummary(input: SummaryInput): string {
  return input.typeSummary || input.summary || input.typeName;
}

export interface UserIdInput {
  readonly userId: number | null;
  readonly roleId: number | null;
  /** `activity_type_id.default_user_id`. */
  readonly typeDefaultUserId: number | null;
  /** `activity_type_id.default_role_id`. */
  readonly typeDefaultRoleId: number | null;
  /** `env.user.id`. */
  readonly currentUserId: number;
}

/**
 * `_compute_user_id` (mail_activity.py:278-284): a type default (user or role)
 * assigns the type's default user, possibly empty; otherwise an activity with
 * neither user nor role is assigned to the current user.
 */
export function computeUserId(input: UserIdInput): number | null {
  if (input.typeDefaultUserId || input.typeDefaultRoleId) {
    return input.typeDefaultUserId;
  }
  if (!input.userId && !input.roleId) {
    return input.currentUserId;
  }
  return input.userId;
}

export interface RoleIdInput {
  readonly roleId: number | null;
  /** `activity_type_id.default_user_id`. */
  readonly typeDefaultUserId: number | null;
  /** `activity_type_id.default_role_id`. */
  readonly typeDefaultRoleId: number | null;
}

/**
 * `_compute_role_id` (mail_activity.py:286-290): a type default (user or role)
 * assigns the type's default role, possibly empty; otherwise the role stays.
 */
export function computeRoleId(input: RoleIdInput): number | null {
  if (input.typeDefaultUserId || input.typeDefaultRoleId) {
    return input.typeDefaultRoleId;
  }
  return input.roleId;
}

/**
 * `_compute_display_name` (mail_activity.py:597-601): the summary, or the
 * activity type display name when the summary is empty.
 */
export function computeDisplayName(
  summary: string | null,
  activityTypeDisplayName: string,
): string {
  return summary || activityTypeDisplayName;
}
