// Google Calendar working-location events: the pure parts of Odoo 20
// hr_calendar_google/models/google_sync.py. Events are plain structural
// objects (the GoogleEvent wrapper is not ported) and the ORM calls are
// caller-supplied.

import type { WorkLocationRef, WorkLocationType } from './work-location';

/** The `start` block of a Google event. */
export interface GoogleEventStart {
  readonly date?: string | null;
  readonly dateTime?: string | null;
}

/** The `workingLocationProperties` block of a Google working-location event. */
export interface GoogleWorkingLocationProperties {
  readonly type?: string;
  readonly customLocation?: { readonly label?: string | null } | null;
  readonly homeOffice?: { readonly label?: string | null } | null;
  readonly officeLocation?: { readonly label?: string | null } | null;
}

/** The Google event fields this addon reads. */
export interface GoogleWorkingLocationEvent {
  readonly eventType?: string;
  readonly start?: GoogleEventStart | null;
  readonly workingLocationProperties?: GoogleWorkingLocationProperties | null;
}

/** The English defaults Odoo uses for its translated location labels. */
export const DEFAULT_WORK_LOCATION_LABELS = {
  custom: 'Custom',
  home: 'Home',
  office: 'Office',
} as const;

/** One parsed `_get_location_data` result; `name` stays nullable like Odoo's label. */
export interface ParsedWorkLocation {
  readonly locationType: WorkLocationType;
  readonly name: string | null;
}

/**
 * Whether a Google event is a working-location event.
 *
 * Odoo 20 source: odoo-old/addons/hr_calendar_google/models/google_sync.py:13
 * and :19 (`e.eventType == 'workingLocation'`).
 */
export function isWorkingLocationEvent(event: GoogleWorkingLocationEvent): boolean {
  return event.eventType === 'workingLocation';
}

/** Working-location events split from the rest. */
export interface WorkingLocationPartition<T extends GoogleWorkingLocationEvent> {
  readonly workingLocationEvents: T[];
  readonly otherEvents: T[];
}

/**
 * Split events into working-location events and the rest.
 *
 * Odoo 20 source: odoo-old/addons/hr_calendar_google/models/google_sync.py:10-20.
 * The working-location events are both the ones pre-processed into employee
 * locations and the ones skipped from becoming calendar events.
 */
export function partitionWorkingLocationEvents<T extends GoogleWorkingLocationEvent>(
  events: readonly T[],
): WorkingLocationPartition<T> {
  const workingLocationEvents: T[] = [];
  const otherEvents: T[] = [];
  for (const event of events) {
    if (isWorkingLocationEvent(event)) {
      workingLocationEvents.push(event);
    } else {
      otherEvents.push(event);
    }
  }
  return { workingLocationEvents, otherEvents };
}

function readLabel(
  container: { readonly label?: string | null } | null | undefined,
  fallback: string,
): string | null {
  if (!container || container.label === undefined) {
    return fallback;
  }
  return container.label;
}

/**
 * Extract the Odoo location type and name from a Google working-location
 * event: custom locations are `other`, home offices `home` and office
 * locations `office`, each with its label or the English default.
 *
 * Odoo 20 source: odoo-old/addons/hr_calendar_google/models/google_sync.py:22-31
 * (_get_location_data). Odoo assumes the nested block exists; a missing one
 * falls back to the default here instead of raising KeyError.
 */
export function getWorkingLocationData(
  event: GoogleWorkingLocationEvent,
): ParsedWorkLocation | null {
  const properties = event.workingLocationProperties;
  if (!properties) {
    return null;
  }
  switch (properties.type) {
    case 'customLocation':
      return {
        locationType: 'other',
        name: readLabel(properties.customLocation, DEFAULT_WORK_LOCATION_LABELS.custom),
      };
    case 'homeOffice':
      return { locationType: 'home', name: DEFAULT_WORK_LOCATION_LABELS.home };
    case 'officeLocation':
      return {
        locationType: 'office',
        name: readLabel(properties.officeLocation, DEFAULT_WORK_LOCATION_LABELS.office),
      };
    default:
      return null;
  }
}

/** A work location and the events that name it. */
export interface WorkingLocationGroup<T extends GoogleWorkingLocationEvent> {
  readonly location: WorkLocationRef;
  readonly events: T[];
}

/**
 * Group events by their (location_type, name), in first-seen order, skipping
 * events without a usable name.
 *
 * Odoo 20 source: odoo-old/addons/hr_calendar_google/models/google_sync.py:36-40
 * (`gevents_by_location_data`).
 */
export function groupWorkingLocationEvents<T extends GoogleWorkingLocationEvent>(
  events: readonly T[],
): WorkingLocationGroup<T>[] {
  const groups = new Map<string, WorkingLocationGroup<T>>();
  for (const event of events) {
    const data = getWorkingLocationData(event);
    if (!data?.name) {
      continue;
    }
    const key = `${data.locationType}\u0000${data.name}`;
    const group = groups.get(key);
    if (group) {
      group.events.push(event);
    } else {
      groups.set(key, {
        location: { locationType: data.locationType, name: data.name },
        events: [event],
      });
    }
  }
  return [...groups.values()];
}

/**
 * The start date of a Google event: `start.date`, falling back to
 * `start.dateTime`; a datetime keeps only its written date part.
 *
 * Odoo 20 source: odoo-old/addons/hr_calendar_google/models/google_sync.py:61-63.
 */
export function getEventStartDate(event: GoogleWorkingLocationEvent): string | null {
  const start = event.start;
  const value = start?.date || start?.dateTime;
  if (!value) {
    return null;
  }
  const timeIndex = value.indexOf('T');
  return timeIndex === -1 ? value : value.slice(0, timeIndex);
}
