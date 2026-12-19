// The hr.work.location and employee weekday plan for Google working-location
// events: steps 1-3 of Odoo 20 hr_calendar_google _sync_employee_locations.
// The ORM search, sudo create and write are caller-supplied.

import {
  type GoogleWorkingLocationEvent,
  getEventStartDate,
  groupWorkingLocationEvents,
} from './google-working-location';
import { type DayField, type WorkLocationRef, dayFieldForDate } from './work-location';

/** An hr.work.location row the caller already searched, with its id. */
export interface ExistingWorkLocation extends WorkLocationRef {
  readonly id: number;
}

/** The events to sync and the locations that already exist. */
export interface WorkingLocationSyncInput {
  readonly events: readonly GoogleWorkingLocationEvent[];
  readonly existingLocations: readonly ExistingWorkLocation[];
}

/** The ORM work the caller has to do after planning. */
export interface WorkingLocationSyncPlan {
  /** Locations to create, in first-seen order (Odoo `to_create`). */
  readonly toCreate: WorkLocationRef[];
  /** Employee weekday writes; resolve each ref to a location id first. */
  readonly updates: Partial<Record<DayField, WorkLocationRef>>;
}

/**
 * The identity Odoo uses for a work location: its type and name pair.
 *
 * Odoo 20 source: odoo-old/addons/hr_calendar_google/models/google_sync.py:42,
 * :47, :52 and :58 (`(loc.location_type, loc.name)` keys).
 */
export function workLocationKey(location: WorkLocationRef): string {
  return `${location.locationType}\u0000${location.name}`;
}

/**
 * Plan the missing hr.work.location creations and the employee weekday
 * location updates for the given Google working-location events.
 *
 * Odoo 20 source: odoo-old/addons/hr_calendar_google/models/google_sync.py:33-68
 * (_sync_employee_locations). Steps 1-3 are pure: group the events by
 * location, list the locations missing from `existingLocations` (Odoo also
 * searches by name; pass the rows that search returns), and map each event's
 * start date to its weekday field, later events overwriting earlier ones.
 * Step 4 is the caller's: create `toCreate`, resolve the refs to ids and
 * write `updates` on the employee only when it exists.
 */
export function planWorkingLocationSync(input: WorkingLocationSyncInput): WorkingLocationSyncPlan {
  const groups = groupWorkingLocationEvents(input.events);

  const locationsByKey = new Map<string, ExistingWorkLocation>();
  for (const location of input.existingLocations) {
    locationsByKey.set(workLocationKey(location), location);
  }

  const toCreate: WorkLocationRef[] = [];
  for (const group of groups) {
    if (!locationsByKey.has(workLocationKey(group.location))) {
      toCreate.push(group.location);
    }
  }

  const updates: Partial<Record<DayField, WorkLocationRef>> = {};
  for (const group of groups) {
    for (const event of group.events) {
      const startDate = getEventStartDate(event);
      if (startDate) {
        updates[dayFieldForDate(startDate)] = group.location;
      }
    }
  }

  return { toCreate, updates };
}
