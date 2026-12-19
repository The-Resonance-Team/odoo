// Pure ports of the hr_fleet extension of fleet.vehicle.assignation.log.
// Source: odoo-old/addons/hr_fleet/models/fleet_vehicle_assignation_log.py
//   _compute_driver_employee_id  :14-33
//   _compute_attachment_number   :35-41
//   create / _update_vehicle_driver :51-74
//   _check_date_overlap          :76-106
// Odoo cases: odoo-old/addons/hr_fleet/tests/test_hr_fleet_driver.py
// (test_driver_employee_multi_company, test_driver_employee_other_company,
// test_assignation_log_create_sets_vehicle_driver,
// test_assignation_overlap_validation).
// The driver-employee compute shares selectDriverEmployee with fleet.vehicle
// (the company is the vehicle's one). The attachment action (:43-49) is a
// view and the searches/writes are the caller's.

import type { CalendarDate } from '@odoo/addon-hr';

export interface AttachmentCountRow {
  /** The `res_id` group of the `_read_group` aggregate. */
  readonly resId: bigint;
  readonly count: number;
}

export interface AttachmentCount {
  readonly docId: bigint;
  readonly count: number;
}

/**
 * _compute_attachment_number (:35-41): the ir.attachment `_read_group` rows
 * keyed by res_id; a record without a row counts 0. The domain and group call
 * are the caller's.
 */
export function computeAttachmentNumber(
  docIds: readonly bigint[],
  rows: readonly AttachmentCountRow[],
): readonly AttachmentCount[] {
  const counts = new Map(rows.map((row) => [row.resId, row.count]));
  return docIds.map((docId) => ({ docId, count: counts.get(docId) ?? 0 }));
}

export interface AssignationLogDriverSource {
  readonly assignationLogId: bigint;
  /** `rec.vehicle_id`; null when the many2one is empty. */
  readonly vehicleId: bigint | null;
  /** `rec.vehicle_id.driver_id`. */
  readonly vehicleDriverId: bigint | null;
  readonly driverId: bigint;
  readonly dateStart: CalendarDate | null;
  readonly dateEnd: CalendarDate | null;
}

export interface VehicleDriverAssignment {
  readonly assignationLogId: bigint;
  readonly vehicleId: bigint;
  readonly driverId: bigint;
  readonly planToChangeVehicle: false;
}

export interface AssignationDriverInput {
  /** `env.context.get('skip_driver_history')` from `create` (:55-56). */
  readonly skipDriverHistory: boolean;
  readonly assignations: readonly AssignationLogDriverSource[];
  /** `fields.Date.context_today(self)`; the caller resolves the timezone. */
  readonly today: CalendarDate;
}

/**
 * _update_vehicle_driver (:60-74): a new assignation log assigns its driver to
 * the vehicle only when the vehicle exists, has no driver yet, and today is
 * inside the assignation period (an open start or end bound does not
 * exclude). It also clears `plan_to_change_vehicle`. Odoo loops over the
 * created records and writes each vehicle as it goes, so a second
 * assignation for the same vehicle in one batch sees the driver written by
 * the first; the port replays that sequential state from the input snapshot.
 */
export function planVehicleDriverFromAssignation(
  input: AssignationDriverInput,
): readonly VehicleDriverAssignment[] {
  if (input.skipDriverHistory) {
    return [];
  }
  const currentDriverByVehicle = new Map<bigint, bigint | null>();
  const assignments: VehicleDriverAssignment[] = [];
  for (const assignation of input.assignations) {
    if (assignation.vehicleId === null) {
      continue;
    }
    // vehicle.driver_id, re-read after each write of the loop.
    let currentDriver = currentDriverByVehicle.get(assignation.vehicleId);
    if (currentDriver === undefined) {
      currentDriver = assignation.vehicleDriverId;
    }
    const started = assignation.dateStart !== null && assignation.dateStart > input.today;
    const ended = assignation.dateEnd !== null && assignation.dateEnd < input.today;
    if (currentDriver !== null || started || ended) {
      continue;
    }
    assignments.push({
      assignationLogId: assignation.assignationLogId,
      vehicleId: assignation.vehicleId,
      driverId: assignation.driverId,
      planToChangeVehicle: false,
    });
    currentDriverByVehicle.set(assignation.vehicleId, assignation.driverId);
  }
  return assignments;
}

export interface AssignationPeriod {
  readonly assignationLogId: bigint;
  readonly vehicleId: bigint;
  readonly driverId: bigint;
  readonly driverName: string | null;
  readonly vehicleName: string | null;
  readonly dateStart: CalendarDate | null;
  readonly dateEnd: CalendarDate | null;
}

/** SQL `a < b` over nullable dates: null (unknown) when either side is NULL. */
function sqlLessThan(left: CalendarDate | null, right: CalendarDate | null): boolean | null {
  if (left === null || right === null) {
    return null;
  }
  return left < right;
}

/** SQL `a > b` over nullable dates: null (unknown) when either side is NULL. */
function sqlGreaterThan(left: CalendarDate | null, right: CalendarDate | null): boolean | null {
  if (left === null || right === null) {
    return null;
  }
  return left > right;
}

/**
 * The overlap condition of _check_date_overlap (:76-97), evaluated with SQL
 * three-valued logic because the domain runs in SQL:
 * - with a date_end: `date_start < date_end AND (date_end > date_start OR date_end = False)`;
 * - without: `date_end = False OR date_end > date_start`;
 * plus the base domain `vehicle_id = rec.vehicle_id AND id != rec.id`.
 * A NULL comparison is unknown and does not match, like SQL WHERE.
 */
export function assignationOverlaps(candidate: AssignationPeriod, rec: AssignationPeriod): boolean {
  if (
    candidate.vehicleId !== rec.vehicleId ||
    candidate.assignationLogId === rec.assignationLogId
  ) {
    return false;
  }
  if (rec.dateEnd !== null) {
    const startsBeforeEnd = sqlLessThan(candidate.dateStart, rec.dateEnd) === true;
    const endsAfterStart = sqlGreaterThan(candidate.dateEnd, rec.dateStart) === true;
    return startsBeforeEnd && (endsAfterStart || candidate.dateEnd === null);
  }
  return candidate.dateEnd === null || sqlGreaterThan(candidate.dateEnd, rec.dateStart) === true;
}

function formatOdooDate(value: CalendarDate | null): string {
  // '%(start)s' % {'start': False} is 'False' in Python.
  return value ?? 'False';
}

/**
 * The ValidationError message of _check_date_overlap (:99-106). The
 * translation wrapper and the search are the caller's; 'Ongoing' is the
 * translated end label for an open assignation.
 */
export function formatAssignationOverlapMessage(
  rec: AssignationPeriod,
  overlapping: AssignationPeriod,
): string {
  return (
    `This assignment overlaps with an existing assignment for ${rec.vehicleName ?? 'False'} ` +
    `(Driver: ${overlapping.driverName ?? 'False'}, Period: ${formatOdooDate(overlapping.dateStart)} ` +
    `to ${overlapping.dateEnd ?? 'Ongoing'})`
  );
}
