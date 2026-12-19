// hr.work.location values and the employee weekday fields the Google
// working-location sync writes. Pure data and date-to-field mapping only;
// searching, creating and writing records belong to the caller.

import { weekdayIndex } from './iso-date';

/**
 * Employee weekday location fields, in Odoo order.
 *
 * Odoo 20 source: odoo-old/addons/hr/models/hr_employee_location.py:6 (DAYS).
 */
export const DAYS = [
  'monday_location_id',
  'tuesday_location_id',
  'wednesday_location_id',
  'thursday_location_id',
  'friday_location_id',
  'saturday_location_id',
  'sunday_location_id',
] as const;

/** One employee weekday location field. */
export type DayField = (typeof DAYS)[number];

/**
 * hr.work.location.location_type selection values.
 *
 * Odoo 20 source: odoo-old/addons/hr/models/hr_work_location.py
 * (location_type).
 */
export type WorkLocationType = 'home' | 'office' | 'other';

/** The (location_type, name) pair Odoo treats as a work location's identity. */
export interface WorkLocationRef {
  readonly locationType: WorkLocationType;
  readonly name: string;
}

/**
 * The employee weekday field for an ISO date.
 *
 * Odoo 20 source: odoo-old/addons/hr_calendar_google/models/google_sync.py:56
 * and :63-64 (`days[dt.weekday()]`).
 */
export function dayFieldForDate(isoDate: string): DayField {
  return DAYS[weekdayIndex(isoDate)];
}
