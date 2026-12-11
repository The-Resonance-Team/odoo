// Pure ports of the maintenance.mixin computes.
// Source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), lines 89-110.

import {
  addCalendarDays,
  type CalendarDate,
  calendarDaysBetween,
  compareCalendarDates,
} from '@odoo/addon-resource';

import { dateOf, type OdooDateTime } from './dates';
import { toOdooInteger } from './maintenance-common';

/**
 * `_compute_maintenance_team_id` (`:89-92`): a team owned by another company
 * is cleared. The company itself is an input, not an ORM read.
 */
export function computeMixinTeamId(values: {
  readonly teamId: bigint | null;
  readonly teamCompanyId: bigint | null;
  readonly companyId: bigint | null;
}): bigint | null {
  if (values.teamCompanyId !== null && values.teamCompanyId !== values.companyId) {
    return null;
  }
  return values.teamId;
}

/** One `maintenance_ids` row read by `_compute_maintenance_request` (`:95-104`). */
export interface MaintenanceRequestStatRow {
  readonly maintenanceType: string;
  readonly state: string;
  /** `schedule_date`, a naive UTC datetime. */
  readonly scheduleDate: OdooDateTime | null;
  /** `create_date`, a naive UTC datetime. */
  readonly createDate: OdooDateTime;
  /** `close_date`, a calendar day. */
  readonly closeDate: CalendarDate | null;
}

export interface MaintenanceRequestStats {
  /** Mean Time To Repair, assigned to an Integer field (`:99-101`). */
  readonly mttr: number;
  readonly latestFailureDate: CalendarDate | null;
  /** Mean Time Between Failure, assigned to an Integer field (`:103`). */
  readonly mtbf: number;
  readonly estimatedNextFailure: CalendarDate | null;
}

/**
 * `_compute_maintenance_request` (`:95-104`): only done corrective requests
 * are failures; a failure date is the schedule date or the create date. MTTR
 * averages the days to close (a missing close date counts zero), MTBF divides
 * the days since the effective date by the failure count, and the estimated
 * next failure is the latest failure plus MTBF. Both averages pass through
 * the Integer field conversion (`int(value or 0)`).
 */
export function computeMaintenanceRequestStats(
  requests: readonly MaintenanceRequestStatRow[],
  effectiveDate: CalendarDate,
): MaintenanceRequestStats {
  const failures = requests.filter(
    (request) => request.maintenanceType === 'corrective' && request.state === 'done',
  );
  const failureDates = failures.map((request) =>
    dateOf(request.scheduleDate ?? request.createDate),
  );
  const mttrRaw = failures.length
    ? failures.reduce(
        (total, request, index) =>
          total +
          (request.closeDate
            ? calendarDaysBetween(failureDates[index] as CalendarDate, request.closeDate)
            : 0),
        0,
      ) / failures.length
    : 0;
  const latestFailureDate = failureDates.length
    ? failureDates.reduce((latest, date) =>
        compareCalendarDates(date, latest) > 0 ? date : latest,
      )
    : null;
  const mtbfRaw = latestFailureDate
    ? calendarDaysBetween(effectiveDate, latestFailureDate) / failures.length
    : 0;
  const mtbf = toOdooInteger(mtbfRaw);
  const estimatedNextFailure =
    mtbf && latestFailureDate ? addCalendarDays(latestFailureDate, mtbf) : null;
  return {
    mttr: toOdooInteger(mttrRaw),
    latestFailureDate,
    mtbf,
    estimatedNextFailure,
  };
}

/**
 * `_compute_maintenance_count` (`:107-110`): every request counts, and the
 * open count excludes the done and cancelled states.
 */
export function computeMaintenanceCounts(states: readonly string[]): {
  readonly maintenanceCount: number;
  readonly maintenanceOpenCount: number;
} {
  return {
    maintenanceCount: states.length,
    maintenanceOpenCount: states.filter((state) => state !== 'done' && state !== 'cancelled')
      .length,
  };
}
