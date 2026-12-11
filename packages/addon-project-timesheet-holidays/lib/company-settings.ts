// Pure ports of the company and settings wiring of
// project_timesheet_holidays.
// Source: odoo-old/addons/project_timesheet_holidays/models/
//   res_company.py:14-28          _create_internal_project_task
//   res_config_settings.py:21-29  _onchange_timesheet_project_id, _onchange_timesheet_task_id
// The create/write calls stay in the caller.

export interface TimeoffTaskValues {
  readonly name: 'Time Off';
  readonly projectId: bigint;
  readonly active: true;
  readonly companyId: bigint;
}

/**
 * `_create_internal_project_task` (:14-28): a company without a time off task
 * gets one on its internal project; an existing one is kept.
 */
export function planTimeoffTaskCreation(input: {
  readonly companyId: bigint;
  readonly internalProjectId: bigint;
  readonly hasLeaveTimesheetTask: boolean;
}): TimeoffTaskValues | null {
  if (input.hasLeaveTimesheetTask) return null;
  return {
    name: 'Time Off',
    projectId: input.internalProjectId,
    active: true,
    companyId: input.companyId,
  };
}

/**
 * `_onchange_timesheet_project_id` (:21-24): the time off task is cleared
 * when it does not belong to the chosen internal project. Returns null to
 * clear it, undefined when nothing changes.
 */
export function onchangeInternalProject(input: {
  readonly internalProjectId: bigint | null;
  readonly leaveTimesheetTaskProjectId: bigint | null;
}): bigint | null | undefined {
  return input.internalProjectId !== input.leaveTimesheetTaskProjectId ? null : undefined;
}

/**
 * `_onchange_timesheet_task_id` (:26-29): the internal project follows the
 * chosen time off task. Returns the project id, or undefined when no task is
 * set (nothing changes).
 */
export function onchangeTimesheetTask(input: {
  readonly leaveTimesheetTaskProjectId: bigint | null;
}): bigint | null | undefined {
  return input.leaveTimesheetTaskProjectId !== null ? input.leaveTimesheetTaskProjectId : undefined;
}
