// Pure ports of the Google Calendar access and modification decisions on
// calendar events. Source: odoo-old/addons/google_calendar/models/calendar_event.py
// (pinned 67611077d3ee). Access checks, mail and DML stay in the caller;
// docs/diff/google-calendar.md maps every method.

import { checkValuesToSync, type OdooValues } from './event-sync';

/** `CalendarEvent.MEET_ROUTE` (calendar_event.py:19): a Google Meet URL host. */
export const MEET_ROUTE = 'meet.google.com';

export type VideocallSource = 'google_meet';

/**
 * `_compute_videocall_source` (calendar_event.py:45-48): a video call location
 * on the Meet route selects google_meet; otherwise the base compute applies
 * (null here).
 */
export function computeVideocallSource(
  videocallLocation: string | null | undefined,
): VideocallSource | null {
  return (videocallLocation ?? '').includes(MEET_ROUTE) ? 'google_meet' : null;
}

/**
 * `_compute_user_can_edit` (calendar_event.py:50-55): a reader or free/busy
 * reader on the calendar cannot edit, whatever the base compute decided.
 */
export function computeUserCanEdit(
  baseCanEdit: boolean,
  userAccessRole: string | null | undefined,
): boolean {
  if (userAccessRole === 'reader' || userAccessRole === 'freeBusyReader') {
    return false;
  }
  return baseCanEdit;
}

/**
 * `_check_alarm_ids_sync_limit` (calendar_event.py:121-129): Google accepts at
 * most 5 reminders, so a synced event with more logs a message. Returns
 * whether the warning applies.
 */
export function shouldWarnAlarmIdsSyncLimit(alarmCount: number, isUserSynced: boolean): boolean {
  return alarmCount > 5 && isUserSynced;
}

/** The exact warning body of `_check_alarm_ids_sync_limit`. */
export const ALARM_IDS_SYNC_LIMIT_MESSAGE =
  'This event has more than 5 reminders, only the first 5 will be synced to Google Calendar.';

export interface ModifyEventPermissionInput {
  readonly values: OdooValues;
  /** `skip_event_permission` context (account reset). */
  readonly skipEventPermission: boolean;
  readonly guestsReadonly: boolean;
  readonly eventUserId: number | null;
  readonly currentUserId: number;
}

export interface ModifyEventPermissionPlan {
  readonly allowed: boolean;
  /** The ValidationError body when not allowed. */
  readonly error: string | null;
}

export const MODIFY_EVENT_PERMISSION_ERROR =
  'The following event can only be updated by the organizer according to the event permissions set on Google Calendar.';

/**
 * `_check_modify_event_permission` (calendar_event.py:131-147): a write is
 * checked only when it is synchronizable. It is always allowed when it
 * restarts the sync, skips the permission, or archives the event. Otherwise a
 * guest-read-only Google event may only be written by its organizer.
 */
export function planModifyEventPermission(
  input: ModifyEventPermissionInput,
): ModifyEventPermissionPlan {
  const googleSyncRestart = Boolean(input.values.need_sync) && Object.keys(input.values).length > 0;
  const archiving = Object.hasOwn(input.values, 'active') && !input.values.active;
  const isSynchronizable = checkValuesToSync(input.values);
  if (googleSyncRestart || input.skipEventPermission || !isSynchronizable || archiving) {
    return { allowed: true, error: null };
  }
  if (input.guestsReadonly && input.currentUserId !== input.eventUserId) {
    return { allowed: false, error: MODIFY_EVENT_PERMISSION_ERROR };
  }
  return { allowed: true, error: null };
}

export interface SkipSendMailStatusUpdateInput {
  readonly isGoogleSynced: boolean;
  readonly isGoogleCalendarValid: boolean;
  /** The result of the base `_skip_send_mail_status_update`. */
  readonly baseSkip: boolean;
}

/**
 * `_skip_send_mail_status_update` (calendar_event.py:149-154): no mail when the
 * user is synced with a valid Google token; otherwise the calendar decision.
 */
export function skipSendMailStatusUpdate(input: SkipSendMailStatusUpdateInput): boolean {
  if (input.isGoogleSynced && input.isGoogleCalendarValid) {
    return true;
  }
  return input.baseSkip;
}

export interface EventCancelInput {
  readonly eventUserId: number | null;
  readonly currentUserId: number;
  readonly attendeePartnerIds: readonly number[];
  readonly currentPartnerId: number | null;
}

export interface EventCancelPlan {
  /** The organizer cancels (deletes) the event. */
  readonly cancelEvent: boolean;
  /** Attendee partners set to declined when the user is not the organizer. */
  readonly declinePartnerIds: readonly number[];
}

/**
 * `_cancel` (calendar_event.py:443-450): only the owner cancels the event;
 * anyone else has their attendee declined. Odoo writes the attendee state,
 * the port returns the plan.
 */
export function planEventCancel(input: EventCancelInput): EventCancelPlan {
  const cancelEvent = input.eventUserId === input.currentUserId;
  if (cancelEvent) {
    return { cancelEvent: true, declinePartnerIds: [] };
  }
  const decline = new Set<number>();
  if (input.currentPartnerId != null) {
    for (const partnerId of input.attendeePartnerIds) {
      if (partnerId === input.currentPartnerId) {
        decline.add(partnerId);
      }
    }
  }
  return { cancelEvent: false, declinePartnerIds: [...decline] };
}

/**
 * The Google half of `_check_private_event_conditions`
 * (calendar_event.py:478-483): a members-only event is hidden from a calendar
 * reader. The base privacy decision stays in addon-calendar.
 */
export function isPrivateEventBlockedForReader(
  effectivePrivacy: string | null | undefined,
  userAccessRole: string | null | undefined,
): boolean {
  return effectivePrivacy === 'members_only' && userAccessRole === 'reader';
}
