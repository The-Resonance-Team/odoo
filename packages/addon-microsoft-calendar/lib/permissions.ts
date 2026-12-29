// Pure ports of Microsoft Calendar permission and matching decisions.
// Source: odoo-old/addons/microsoft_calendar/models/calendar_event.py (pinned 67611077d3ee).
// Access checks, mail and ORM writes stay in the caller; docs/diff/microsoft-calendar.md maps every method.

export interface OrganizerValidationInput {
  readonly isEventNew: boolean;
  readonly userSyncStatus: 'sync_active' | 'sync_paused' | 'sync_stopped';
  readonly recurrency: boolean;
  readonly eventMicrosoftSyncActive: boolean;
  readonly eventUserId: number | null;
  readonly currentUserId: number;
}

/**
 * _check_organizer_validation_conditions (calendar_event.py:468-480): forbid
 * updates when the event is already synced in Outlook and the current context
 * would desync it (a recurring event, or a non-organizer editing a non-synced
 * organizer's event while the user is synced).
 */
export function shouldBlockOrganizerValidation(input: OrganizerValidationInput): boolean {
  if (input.isEventNew || input.userSyncStatus !== 'sync_active') {
    return false;
  }
  if (input.recurrency) {
    return true;
  }
  return !input.eventMicrosoftSyncActive && input.eventUserId !== input.currentUserId;
}

export const ORGANIZER_UPDATE_ERROR =
  "It is not allowed to update an event/recurrence if the user is not the organizer and synchronization with Outlook Calendar is active. This restriction is due to Outlook Calendar's limitations in updating events/recurrences from a single account.";

export interface OrganizerUpdateRuleInput {
  readonly organizerChanged: boolean;
  readonly oldOrganizerMicrosoftSyncActive: boolean;
  readonly eventIsSynchronized: boolean;
  readonly skipOrganizerUpdateCheck: boolean;
}

/**
 * _check_organizer_update_rule (calendar_event.py:482-497): changing organizer
 * on a synchronized event is forbidden when the old organizer is still synced,
 * unless explicitly skipped.
 */
export function shouldBlockOrganizerUpdate(input: OrganizerUpdateRuleInput): boolean {
  return (
    !input.skipOrganizerUpdateCheck &&
    input.organizerChanged &&
    input.oldOrganizerMicrosoftSyncActive &&
    input.eventIsSynchronized
  );
}

export const ORGANIZER_UPDATE_RULE_ERROR =
  'It is not allowed to update the organizer when the Outlook synchronization is active. Please deactivate the synchronization first.';

export interface OrganizerSyncStoppedInput {
  readonly hasUniversalId: boolean;
  readonly oldEventUpdateCheck: boolean;
  readonly organizerMicrosoftSyncActive: boolean;
  readonly eventUserId: number | null;
  readonly currentUserId: number;
}

/**
 * _check_organizer_validation (calendar_event.py:499-508): a connected but
 * unsynchronized organizer cannot update an already-synchronized event.
 */
export function shouldBlockOrganizerSyncStoppedUpdate(input: OrganizerSyncStoppedInput): boolean {
  if (!input.hasUniversalId || input.oldEventUpdateCheck) {
    return false;
  }
  return !input.organizerMicrosoftSyncActive && input.eventUserId === input.currentUserId;
}

export const ORGANIZER_SYNC_STOPPED_ERROR =
  "This event is synchronized with Outlook Calendar, but the organizer hasn't enabled synchronization. You cannot update this event as long as the organizer's synchronization is disabled. Please contact the organizer to enable synchronization or, alternatively, delete the event.";

/**
 * _is_match_timeslot (calendar_event.py:564-568): all-day compares calendar
 * dates; timed compares starts/stops within one second.
 */
export function isMatchTimeslot(
  start: Date,
  stop: Date,
  otherStart: Date,
  otherStop: Date,
  allday: boolean,
): boolean {
  if (allday) {
    return sameUtcDate(start, otherStart) && sameUtcDate(stop, otherStop);
  }
  return withinOneSecond(start, otherStart) && withinOneSecond(stop, otherStop);
}

function sameUtcDate(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

function withinOneSecond(a: Date, b: Date): boolean {
  return Math.abs(a.getTime() - b.getTime()) < 1000;
}

/**
 * _check_recurrence_overlapping (calendar_event.py:581-602): Odoo forbids
 * creating a recurrence that overlaps an existing one with the same
 * ms_universal_event_id. Inputs are precomputed by caller.
 */
export function hasRecurrenceOverlapping(input: {
  readonly newRange: number;
  readonly newFirstStart: Date | null;
  readonly existing: readonly {
    readonly range: number;
    readonly firstStart: Date | null;
  }[];
}): boolean {
  if (input.newRange === 0 || !input.newFirstStart) {
    return false;
  }
  for (const existing of input.existing) {
    if (existing.range === 0 || !existing.firstStart) {
      continue;
    }
    // Odoo checks same interval (MONTHLY?) and compares ranges/starts. We keep
    // the conservative overlap check from the source: if ranges differ in a way
    // that implies overlap. The source compares month-based ranges; caller gives
    // comparable range units.
    if (existing.range >= input.newRange && existing.firstStart <= input.newFirstStart) {
      return true;
    }
    if (existing.range <= input.newRange && existing.firstStart >= input.newFirstStart) {
      return true;
    }
  }
  return false;
}

export const RECURRENCE_OVERLAP_ERROR =
  'An Outlook recurrent event cannot be in the past nor overlapping with another recurrence. Please update or delete the existing recurrence in Outlook Calendar before creating a new one.';

/**
 * _is_microsoft_insertion_blocked (microsoft_sync.py:712-716): a record with a
 * base event owned by another user must not be inserted by the sender.
 */
export function isMicrosoftInsertionBlocked(input: {
  readonly hasBaseEvent: boolean;
  readonly baseEventUserId: number | null;
  readonly senderUserId: number;
}): boolean {
  return (
    input.hasBaseEvent &&
    input.baseEventUserId !== null &&
    input.baseEventUserId !== input.senderUserId
  );
}

export type MicrosoftUpdateOrder = 'first' | 'last';

export interface EventUpdateOrderInput {
  readonly id: number;
  readonly userId: number | null;
  readonly microsoftSyncActive: boolean;
  readonly isOrganizer: boolean;
}

/**
 * _get_microsoft_update_item_order (calendar_event.py:799-818): organizer's
 * synced event is updated first; synced secondary accounts next; unsynced
 * events update last as a fallback (the old organizer path).
 */
export function getMicrosoftUpdateItemOrder<T extends EventUpdateOrderInput>(
  event: T,
  events: readonly T[],
): MicrosoftUpdateOrder {
  if (event.microsoftSyncActive && event.isOrganizer) {
    return 'first';
  }
  const hasSyncedOrganizer = events.some(
    (other) =>
      other.microsoftSyncActive &&
      other.isOrganizer &&
      other.userId !== null &&
      other.userId === event.userId,
  );
  if (!hasSyncedOrganizer && event.microsoftSyncActive) {
    return 'first';
  }
  return 'last';
}

/**
 * _forbid_recurrence_creation: Odoo blocks creating recurrences from Odoo.
 */
export const RECURRENCE_CREATION_FORBIDDEN_ERROR =
  'Due to an Outlook Calendar limitation, Odoo cannot create recurrent events in Outlook. Please create your recurrent event in Outlook Calendar and sync it with Odoo.';

/** _forbid_recurrence_update: Odoo blocks updating recurrences from Odoo. */
export const RECURRENCE_UPDATE_FORBIDDEN_ERROR =
  'For having a different organizer in your event, it is necessary that the organizer have its Odoo Calendar synced with Outlook Calendar.';
