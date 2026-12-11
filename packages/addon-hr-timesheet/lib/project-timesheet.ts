// Pure ports of the hr_timesheet computes on project.project.
// Source: odoo-old/addons/hr_timesheet/models/project_project.py (pinned
// 67611077d3ee). Read groups, ORM writes and translations stay in the caller.
//   _compute_encode_uom_in_days      :40-41
//   _compute_timesheet_encode_uom_id :43-47
//   _compute_allow_timesheets        :49-52
//   _compute_is_internal_project     :54-57
//   _compute_remaining_hours         :71-82
//   _compute_timesheet_stat_values   :84-120
//   _compute_total_timesheet_time    :149-170
//   _compute_display_name            :204-213

import { floatRound } from '@odoo/addon-uom';

import { pythonRound } from './python-round';

/** `_compute_encode_uom_in_days` (:40-41): the company encodes timesheets in days. */
export function computeEncodeUomInDays(
  companyTimesheetEncodeUomId: bigint | null,
  dayUomId: bigint,
): boolean {
  return companyTimesheetEncodeUomId === dayUomId;
}

/**
 * `_compute_timesheet_encode_uom_id` (:43-47): the project company's unit,
 * falling back to the environment company's.
 */
export function computeTimesheetEncodeUomId(
  projectCompanyUomId: bigint | null,
  envCompanyUomId: bigint | null,
): bigint | null {
  return projectCompanyUomId || envCompanyUomId;
}

export interface AllowTimesheetsValues {
  /** `t._origin` exists, i.e. the project is saved. */
  readonly hasOrigin: boolean;
  readonly accountId: bigint | null;
  /** The current value: the true default or a previous manual value. */
  readonly allowTimesheets: boolean;
}

/**
 * `_compute_allow_timesheets` (:49-52): a saved project without an analytic
 * account has timesheets disabled; every other project keeps its value (the
 * field defaults to true and is readonly=False).
 */
export function computeAllowTimesheets(values: AllowTimesheetsValues): boolean {
  return values.hasOrigin && !values.accountId ? false : values.allowTimesheets;
}

/**
 * `_compute_is_internal_project` (:54-57): the project is its company's
 * internal project. A new record (null id) never equals one.
 */
export function computeIsInternalProject(
  projectId: bigint | null,
  companyInternalProjectId: bigint | null,
): boolean {
  return projectId !== null && projectId === companyInternalProjectId;
}

export interface RemainingHoursValues {
  /** `unit_amount:sum` of the project's timesheets; 0 without any. */
  readonly unitAmountSum: number;
  readonly allocatedHours: number;
}

export interface RemainingHours {
  readonly effectiveHours: number;
  readonly remainingHours: number;
  readonly isProjectOvertime: boolean;
}

/**
 * `_compute_remaining_hours` (:71-82): the effective hours are the timesheet
 * sum at 2 digits with Python round; the remainder can go negative and then
 * flags overtime.
 */
export function computeRemainingHours(values: RemainingHoursValues): RemainingHours {
  const effectiveHours = pythonRound(values.unitAmountSum, 2);
  const remainingHours = values.allocatedHours - effectiveHours;
  return { effectiveHours, remainingHours, isProjectOvertime: remainingHours < 0 };
}

export interface TimesheetStatValues {
  /** `uom.product_uom_hour.factor`. */
  readonly hourUomFactor: number;
  /** `timesheet_encode_uom_id.factor`. */
  readonly encodeUomFactor: number;
  /** `timesheet_encode_uom_id.name`. */
  readonly encodeUomName: string;
  readonly allocatedHours: number;
  readonly totalTimesheetTime: number;
}

export interface TimesheetStat {
  /** `stat_timesheet_value`; null for Odoo's False. */
  readonly statTimesheetValue: string | null;
  /** `stat_extra_time_value`; null for Odoo's False. */
  readonly statExtraTimeValue: string | null;
  /** `stat_success_rate`; null for Odoo's False (a Float stores 0). */
  readonly statSuccessRate: number | null;
}

/**
 * `_compute_timesheet_stat_values` (:84-120): allocated time is converted to
 * the encoding unit, the success rate is the rounded percentage, and the
 * labels are the effective/allocated pair plus, above 100%, the exceeding time
 * and rate. Without allocated time the label is the effective time alone.
 * The format strings are English; Odoo translates them.
 */
export function computeTimesheetStatValues(values: TimesheetStatValues): TimesheetStat {
  if (values.encodeUomFactor === 0) {
    throw new Error('timesheet encode UoM factor is zero');
  }
  const uomRatio = values.hourUomFactor / values.encodeUomFactor;
  const allocated = values.allocatedHours * uomRatio;
  const effective = values.totalTimesheetTime;
  if (allocated !== 0) {
    const successRate = pythonRound((100 * effective) / allocated);
    return {
      statTimesheetValue: `${pythonRound(effective)} / ${pythonRound(allocated)} ${values.encodeUomName}`,
      statExtraTimeValue:
        successRate > 100
          ? `${pythonRound(effective - allocated)} ${values.encodeUomName} (+${pythonRound((100 * (effective - allocated)) / allocated)}%)`
          : null,
      statSuccessRate: successRate,
    };
  }
  return {
    statTimesheetValue: `${pythonRound(effective)} ${values.encodeUomName}`,
    statExtraTimeValue: null,
    statSuccessRate: null,
  };
}

export interface TimesheetTimeRow {
  /** `product_uom_id.factor`; null when the timesheet has no UoM. */
  readonly productUomFactor: number | null;
  readonly unitAmount: number;
}

export interface TotalTimesheetTimeValues {
  readonly encodeUomInDays: boolean;
  /** `timesheet_encode_uom_id.factor`. */
  readonly encodeUomFactor: number;
  /** `_read_group` rows of this project: (product_uom_id, unit_amount:sum). */
  readonly rows: readonly TimesheetTimeRow[];
}

/**
 * `_compute_total_timesheet_time` (:149-170): each timesheet amount is first
 * brought to the reference unit (its own UoM factor, or the project's when
 * missing; a raw amount when the project encodes in days), then converted to
 * the encoding unit and rounded at 2 digits with Odoo's float_round.
 */
export function computeTotalTimesheetTime(values: TotalTimesheetTimeValues): number {
  if (values.encodeUomFactor === 0) {
    throw new Error('timesheet encode UoM factor is zero');
  }
  let totalTime = 0;
  for (const row of values.rows) {
    const factor = row.productUomFactor || values.encodeUomFactor;
    totalTime += row.unitAmount * (values.encodeUomInDays ? 1 : factor);
  }
  return floatRound(totalTime / values.encodeUomFactor, { precisionDigits: 2 });
}

export interface ProjectDisplayNameValues {
  readonly displayName: string;
  /** `company_id.name`; the field is required. */
  readonly companyName: string;
  readonly isInternalProject: boolean;
  /** `len(allowed_company_ids or [])`. */
  readonly allowedCompanyCount: number;
}

/**
 * `_compute_display_name` (:204-213): with several allowed companies an
 * internal project gets its company appended.
 */
export function computeProjectDisplayName(values: ProjectDisplayNameValues): string {
  if (values.allowedCompanyCount <= 1 || !values.isInternalProject) {
    return values.displayName;
  }
  return `${values.displayName} - ${values.companyName}`;
}
