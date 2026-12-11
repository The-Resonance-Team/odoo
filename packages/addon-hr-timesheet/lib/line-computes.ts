// Pure ports of the hr_timesheet account.analytic.line computes.
// Source: odoo-old/addons/hr_timesheet/models/account_analytic_line.py
// (pinned 67611077d3ee)
//   _compute_message_partner_ids   :98-100
//   _compute_display_name          :103-109
//   _is_readonly                   :112-115
//   _compute_readonly_timesheet    :117-125
//   _compute_encoding_uom_id       :132-134
//   _compute_partner_id            :137-141
//   _compute_project_id            :144-148
//   _compute_task_id               :151-152
//   _compute_user_id               :163-165
//   _compute_department_id         :168-169
//   _compute_calendar_display_name :172-205
// Recordsets, the ORM, context, translations and the account move link stay
// in the caller: every function takes plain values and returns the computed
// value.

import { convertHoursToDays, pythonRound, type ConvertHoursToDaysValues } from './units';

/**
 * `_compute_message_partner_ids` (:98-100): the line follows its task's
 * message partners; a line without a task gets the empty set.
 */
export function computeMessagePartnerIds(
  taskMessagePartnerIds: readonly bigint[] | null,
): readonly bigint[] {
  return taskMessagePartnerIds ?? [];
}

export interface DisplayNameValues {
  /** `name`, the base display name of a line without a project. */
  readonly name: string;
  /** `project_id.display_name`; null when the line has no project. */
  readonly projectDisplayName: string | null;
  /** `task_id.display_name`; null when the line has no task. */
  readonly taskDisplayName: string | null;
}

/**
 * `_compute_display_name` (:103-109): a line with a project shows
 * "project - task", or the project alone without a task; a line without a
 * project keeps the base display name (`name`, odoo/orm/models.py:1504-1516).
 */
export function computeDisplayName(values: DisplayNameValues): string {
  if (values.projectDisplayName == null) {
    return values.name;
  }
  return values.taskDisplayName == null
    ? values.projectDisplayName
    : `${values.projectDisplayName} - ${values.taskDisplayName}`;
}

export interface ReadonlyTimesheetValues {
  /** `user.has_group('base.group_user')`, an internal user. */
  readonly isInternalUser: boolean;
  /** `_is_readonly()` per line, in recordset order. */
  readonly lineIsReadonly: readonly boolean[];
}

/**
 * `_compute_readonly_timesheet` (:117-125): a non-internal (portal) user gets
 * no writable timesheet; an internal user gets one per line's `_is_readonly()`
 * (the base returns false, other modules override it).
 */
export function computeReadonlyTimesheet(values: ReadonlyTimesheetValues): readonly boolean[] {
  if (!values.isInternalUser) {
    return values.lineIsReadonly.map(() => true);
  }
  return [...values.lineIsReadonly];
}

/** `_compute_encoding_uom_id` (:132-134): the company timesheet encoding UoM. */
export function computeEncodingUomId(companyTimesheetEncodeUomId: bigint | null): bigint | null {
  return companyTimesheetEncodeUomId;
}

export interface PartnerComputeValues {
  /**
   * The result of `super()._compute_partner_id()`: the account move line
   * partner or the current partner. The account move link is out of scope.
   */
  readonly basePartnerId: bigint | null;
  readonly projectId: bigint | null;
  readonly taskPartnerId: bigint | null;
  readonly projectPartnerId: bigint | null;
}

/**
 * `_compute_partner_id` (:137-141): after the base compute, a line with a
 * project takes the task partner, else the project partner.
 */
export function computePartnerId(values: PartnerComputeValues): bigint | null {
  if (values.projectId == null) {
    return values.basePartnerId;
  }
  return values.taskPartnerId ?? values.projectPartnerId;
}

export interface ProjectComputeValues {
  readonly projectId: bigint | null;
  readonly taskProjectId: bigint | null;
}

/**
 * `_compute_project_id` (:144-148): a line with a task follows the task's
 * project; an unset task project or an already matching project is kept.
 */
export function computeProjectId(values: ProjectComputeValues): bigint | null {
  if (values.taskProjectId == null || values.projectId === values.taskProjectId) {
    return values.projectId;
  }
  return values.taskProjectId;
}

export interface TaskComputeValues {
  readonly projectId: bigint | null;
  readonly taskId: bigint | null;
}

/** `_compute_task_id` (:151-152): a line without a project loses its task. */
export function computeTaskId(values: TaskComputeValues): bigint | null {
  return values.projectId == null ? null : values.taskId;
}

export interface UserComputeValues {
  readonly hasEmployee: boolean;
  /** `employee_id.user_id`; null when the employee has no user. */
  readonly employeeUserId: bigint | null;
  /** `_default_user()`; see `defaultUser` in ./units. */
  readonly defaultUserId: bigint;
}

/**
 * `_compute_user_id` (:163-165): the employee's user when there is an
 * employee, else the default user.
 */
export function computeUserId(values: UserComputeValues): bigint | null {
  return values.hasEmployee ? values.employeeUserId : values.defaultUserId;
}

/** `_compute_department_id` (:168-169): the employee's department. */
export function computeDepartmentId(employeeDepartmentId: bigint | null): bigint | null {
  return employeeDepartmentId;
}

export interface CalendarDisplayNameValues {
  /** `project_id.display_name`; null when the line has no project. */
  readonly projectDisplayName: string | null;
  /** `unit_amount`, in the company's timesheet encoding UoM. */
  readonly unitAmount: number;
  /** `company.timesheet_encode_uom_id == uom.product_uom_day`. */
  readonly encodeInDays: boolean;
  /** `_get_timesheet_time_day()` inputs; read only when `encodeInDays`. */
  readonly dayConversion?: Omit<ConvertHoursToDaysValues, 'unitAmount'>;
}

/**
 * `_compute_calendar_display_name` (:172-205): no project gives the empty
 * string; a company encoding in days shows the rounded day count; otherwise
 * the hours and minutes, with Python's `round()` and `divmod` on the absolute
 * minutes and a minus sign for a negative amount.
 */
export function computeCalendarDisplayName(values: CalendarDisplayNameValues): string {
  if (values.projectDisplayName == null) {
    return '';
  }
  if (values.encodeInDays) {
    if (!values.dayConversion) {
      throw new Error('dayConversion is required when the company encodes timesheets in days');
    }
    const days = convertHoursToDays({ unitAmount: values.unitAmount, ...values.dayConversion });
    // if days == int(days): days = int(days) (:180-181); int() truncates.
    const displayDays = days === Math.trunc(days) ? Math.trunc(days) : days;
    return `${values.projectDisplayName} (${displayDays}d)`;
  }
  // minutes = round(unit_amount * 60); hours, minutes = divmod(abs(round(minutes)), 60)
  const totalMinutes = Math.abs(pythonRound(values.unitAmount * 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes - hours * 60;
  const sign = values.unitAmount < 0 ? '-' : '';
  return minutes
    ? `${values.projectDisplayName} (${sign}${hours}h${minutes})`
    : `${values.projectDisplayName} (${sign}${hours}h)`;
}
