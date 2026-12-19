// Pure ports of the GoogleEvent value semantics.
// Source: odoo-old/addons/google_calendar/utils/google_event.py (pinned
// 67611077d3ee). Database lookups (odoo_ids, exists, get_odoo_event) stay in
// the caller; docs/diff/google-calendar.md maps every method.

import { deepEqual } from './datetime';

/** One Google API event resource, as returned by the events endpoint. */
export type GoogleEventData = Readonly<Record<string, unknown>>;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/** The event id; Google always sends one, the empty string is a missing value. */
export function getGoogleEventId(event: GoogleEventData): string {
  return asString(event.id) ?? '';
}

/**
 * `rrule` (:25-32): the first recurrence item holding RRULE, or null. A
 * cancelled/ambiguous event carries a plain boolean instead of a list after
 * `clear_type_ambiguity`, so only an array is searched.
 */
export function getEventRrule(event: GoogleEventData): string | null {
  const recurrence = event.recurrence;
  if (!Array.isArray(recurrence)) {
    return null;
  }
  return (
    recurrence.find((item): item is string => typeof item === 'string' && item.includes('RRULE')) ??
    null
  );
}

/** `_is_type_ambiguous` (:164-168): a cancelled event without a recurrence key. */
export function isTypeAmbiguous(event: GoogleEventData): boolean {
  return isCancelled(event) && !Object.hasOwn(event, 'recurrence');
}

export function isCancelled(event: GoogleEventData): boolean {
  return event.status === 'cancelled';
}

export interface AmbiguousEventLink {
  readonly id: string;
  readonly odooId: number | null;
}

/**
 * The decision half of `clear_type_ambiguity` (:90-96): an ambiguous event is
 * a recurrence when its linked Odoo record is one. The google-id/metadata
 * lookup that finds `odooId` is the caller's.
 */
export function resolveTypeAmbiguity(
  events: readonly AmbiguousEventLink[],
  recurrenceOdooIds: ReadonlySet<number>,
): Map<string, boolean> {
  const resolved = new Map<string, boolean>();
  for (const event of events) {
    resolved.set(event.id, event.odooId !== null && recurrenceOdooIds.has(event.odooId));
  }
  return resolved;
}

/**
 * `is_recurrence` (:98-107): true for a resolved recurrence or a recurrence
 * list with an actual RRULE. A stale EXDATE without RRULE is a single event.
 * Odoo logs a warning for an ambiguous event; the port only decides.
 */
export function isRecurrence(event: GoogleEventData): boolean {
  return event.recurrence === true || Boolean(getEventRrule(event));
}

/** `is_recurrent` (:109-111): an instance of a series or the series itself. */
export function isRecurrent(event: GoogleEventData): boolean {
  return Boolean(event.recurringEventId) || isRecurrence(event);
}

/**
 * `is_recurrence_follower` (:115-116): true when the event is not a moved
 * instance, i.e. no original start time or one equal to the current start.
 */
export function isRecurrenceFollower(event: GoogleEventData): boolean {
  const original = event.originalStartTime;
  return !original || deepEqual(original, event.start);
}

/**
 * `full_recurring_event_id` (:118-151): the recurrence id plus the modified
 * instance timestamp, reconstructed from `recurringEventId` (`ID_RANGE`) and
 * `id` (`ID_RANGE_TIMESTAMP`). Null when the event is not recurrent or the
 * ids do not match the documented shapes.
 */
export function fullRecurringEventId(event: GoogleEventData): string | null {
  if (!isRecurrent(event)) {
    return null;
  }
  const id = getGoogleEventId(event);
  const recurringEventId = asString(event.recurringEventId) ?? '';
  const idPrefix = /^(\w+_)/.exec(id);
  const recurringPrefix = /^(\w+_)/.exec(recurringEventId);
  if (!idPrefix || !recurringPrefix || idPrefix[1] !== recurringPrefix[1]) {
    return null;
  }
  const range = /(\w+_R\d+(?:T\d+)?(?:Z)?)/.exec(recurringEventId);
  if (!range) {
    return null;
  }
  const timestamp = /(\d{8}(?:T\d+Z?)?)$/.exec(id);
  if (!timestamp) {
    return null;
  }
  return `${range[1]}_${timestamp[1]}`;
}

/** `get_meeting_url` (:177-181): the video entry point URI, or null. */
export function getMeetingUrl(event: GoogleEventData): string | null {
  const conferenceData = asRecord(event.conferenceData);
  if (!conferenceData) {
    return null;
  }
  const entryPoints = Array.isArray(conferenceData.entryPoints) ? conferenceData.entryPoints : [];
  const video = entryPoints
    .map(asRecord)
    .find((entryPoint) => entryPoint?.entryPointType === 'video');
  return asString(video?.uri);
}

/** `is_available` (:183-184): a transparent event is free. */
export function isAvailable(event: GoogleEventData): boolean {
  return event.transparency === 'transparent';
}

/**
 * `_meta_odoo_id` (:34-41): the Odoo id stored in the shared (else private)
 * extended properties. It may not exist in the database; an unparsable value
 * is null.
 */
export function getMetaOdooId(event: GoogleEventData, dbname: string): number | null {
  const extended = asRecord(event.extendedProperties);
  const properties = asRecord(extended?.shared) ?? asRecord(extended?.private);
  const value = properties?.[`${dbname}_odoo_id`];
  if (value == null || value === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

export interface GoogleEventOwnerInput {
  /** `<dbname>_owner_id` from the shared extended properties, parsed. */
  readonly metadataOwnerId: number | null;
  /** Whether that user still exists (`real_owner.exists()`). */
  readonly metadataOwnerExists: boolean;
  readonly creatorIsSelf: boolean;
  /** The creator email as stored by Google (normalization is the caller's). */
  readonly creatorEmailNormalized: string | null;
  /** The single `res.users` id found by normalized email, if any. */
  readonly userIdByEmail: number | null;
  readonly currentUserId: number;
}

/**
 * `owner` (:57-88): the metadata owner wins when it exists, then a creator
 * flagged self, then the user with the creator's normalized email. Odoo
 * returns an empty recordset when nothing matches; that is null here.
 */
export function resolveOwnerId(input: GoogleEventOwnerInput): number | null {
  if (input.metadataOwnerId && input.metadataOwnerExists) {
    return input.metadataOwnerId;
  }
  if (input.creatorIsSelf) {
    return input.currentUserId;
  }
  if (input.creatorEmailNormalized) {
    return input.userIdByEmail;
  }
  return null;
}

/** `cancelled` (:153-154): the cancelled events of a set, order preserved. */
export function filterCancelledEvents<T extends GoogleEventData>(events: readonly T[]): T[] {
  return events.filter((event) => event.status === 'cancelled');
}
