// Pure port of Odoo 20 fleet.vehicle.assignation.log behavior.
// Source: odoo-old/addons/fleet/models/fleet_vehicle_assignation_log.py
// (pinned 67611077d3ee):
//   _order                 :10
//   _compute_display_name  :17-20
// The hr_fleet extensions of the model are another slice (#291).
// Recordsets, the ORM and DML stay in the caller.

import { type CalendarDate, compareCalendarDates } from './dates';
import { compareNullsFirst, compareStrings, descending } from './ordering';

// ---------------------------------------------------------------------------
// _order = "create_date desc, date_start desc" (:10)
// ---------------------------------------------------------------------------

export interface AssignationOrder {
  /** `create_date`, an ISO datetime string. */
  readonly createDate: string | null;
  readonly dateStart: CalendarDate | null;
}

/**
 * _order (:10): create_date descending, then date_start descending.
 * PostgreSQL DESC puts NULL first and the order does not override it; ISO
 * datetimes compare lexicographically. Ties keep the caller's order.
 */
export function compareAssignationLogOrder(
  left: AssignationOrder,
  right: AssignationOrder,
): number {
  const byCreateDate = compareNullsFirst(
    left.createDate,
    right.createDate,
    descending(compareStrings),
  );
  if (byCreateDate !== 0) {
    return byCreateDate;
  }
  return compareNullsFirst(left.dateStart, right.dateStart, descending(compareCalendarDates));
}

// ---------------------------------------------------------------------------
// _compute_display_name (:17-20)
// ---------------------------------------------------------------------------

export interface AssignationDisplayValues {
  readonly vehicleName: string | null;
  readonly driverName: string | null;
}

/**
 * _compute_display_name: "vehicle - driver". A Many2one name of an unset
 * record is False in Python, rendered 'False' by the f-string.
 */
export function computeAssignationDisplayName(values: AssignationDisplayValues): string {
  return (values.vehicleName ?? 'False') + ' - ' + (values.driverName ?? 'False');
}
