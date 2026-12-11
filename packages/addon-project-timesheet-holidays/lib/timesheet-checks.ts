// Pure ports of the account.analytic.line timesheet protections of
// project_timesheet_holidays.
// Source: odoo-old/addons/project_timesheet_holidays/models/account_analytic.py
//   _is_readonly             :18-19
//   _get_redirect_action     :21-33
//   _unlink_except_linked_leave :35-44
//   _check_can_write         :46-51
//   _check_can_create        :53-56
// The ORM ondelete registration, the searches and the redirect raise stay in
// the caller; every function returns the decision or the error message.

import { computeReadonlyTimesheet } from '@odoo/addon-hr-timesheet';

import type { DomainLeaf } from './leave-timesheets';

/** `_("Timesheets linked to public holidays cannot be deleted.")` */
export const TIMESHEET_PUBLIC_HOLIDAY_UNLINK_ERROR =
  'Timesheets linked to public holidays cannot be deleted.';

/** The time off unlink error (:40). */
export const TIMESHEET_LEAVE_UNLINK_ERROR =
  'You cannot delete timesheets that are linked to time off requests. Please cancel your time off request from the Time Off application instead.';

/** `_("Timesheets linked to public holidays cannot be modified.")` */
export const TIMESHEET_PUBLIC_HOLIDAY_WRITE_ERROR =
  'Timesheets linked to public holidays cannot be modified.';

/** The time off write/create error (:50, :55). */
export const TIMESHEET_LEAVE_WRITE_ERROR =
  'Timesheets related to time off cannot be created or modified. Please manage your requests in the Time Off app instead.';

export interface TimesheetLeaveRef {
  readonly holidayId: bigint | null;
  readonly globalLeaveId: bigint | null;
}

/**
 * `_is_readonly` (:18-19): a line linked to a time off or a public holiday
 * is readonly on top of the base decision.
 */
export function isReadonlyTimesheet(
  values: TimesheetLeaveRef & { readonly baseReadonly: boolean },
): boolean {
  return values.baseReadonly || values.holidayId !== null || values.globalLeaveId !== null;
}

/**
 * `_compute_readonly_timesheet` (hr_timesheet account_analytic_line.py:117-125)
 * fed by the project_timesheet_holidays `_is_readonly` override: a portal
 * user gets no writable line, an internal user gets one per line decision.
 */
export function computeTimesheetReadonly(values: {
  readonly isInternalUser: boolean;
  readonly lines: readonly (TimesheetLeaveRef & { readonly baseReadonly: boolean })[];
}): readonly boolean[] {
  return [
    ...computeReadonlyTimesheet({
      isInternalUser: values.isInternalUser,
      lineIsReadonly: values.lines.map((line) => isReadonlyTimesheet(line)),
    }),
  ];
}

export interface TimesheetRedirectAction {
  readonly name: 'Time Off';
  readonly type: 'ir.actions.act_window';
  readonly resModel: 'hr.leave';
  readonly views: readonly (readonly [viewId: bigint, viewType: string])[];
  readonly domain: readonly DomainLeaf[];
  readonly resId?: bigint;
}

/**
 * `_get_redirect_action` (:21-33): the time off list/form action, or the
 * form alone on the single holiday.
 */
export function getTimesheetRedirectAction(input: {
  readonly leaveFormViewId: bigint;
  readonly leaveTreeViewId: bigint;
  readonly holidayIds: readonly bigint[];
}): TimesheetRedirectAction {
  const action: TimesheetRedirectAction = {
    name: 'Time Off',
    type: 'ir.actions.act_window',
    resModel: 'hr.leave',
    views: [
      [input.leaveTreeViewId, 'list'],
      [input.leaveFormViewId, 'form'],
    ],
    domain: [['id', 'in', input.holidayIds]],
  };
  if (input.holidayIds.length === 1) {
    return {
      ...action,
      views: [[input.leaveFormViewId, 'form']],
      resId: input.holidayIds[0],
    };
  }
  return action;
}

export type TimesheetUnlinkCheck =
  | { readonly kind: 'user-error'; readonly message: string }
  | {
      readonly kind: 'redirect';
      readonly message: string;
      readonly action: TimesheetRedirectAction;
    }
  | null;

export interface TimesheetUnlinkValues {
  readonly lines: readonly TimesheetLeaveRef[];
  readonly userHasHolidaysGroup: boolean;
  readonly userId: bigint | null;
  /** `holiday_id.sudo().user_id` per holiday. */
  readonly holidayUserIds: ReadonlyMap<bigint, readonly bigint[]>;
  readonly leaveFormViewId: bigint;
  readonly leaveTreeViewId: bigint;
}

/**
 * `_unlink_except_linked_leave` (:35-44): a public holiday line is never
 * deletable; a time off line is a redirect warning for the holidays users and
 * the holiday's own users, a plain error for everyone else.
 */
export function checkTimesheetUnlink(values: TimesheetUnlinkValues): TimesheetUnlinkCheck {
  if (values.lines.some((line) => line.globalLeaveId !== null)) {
    return { kind: 'user-error', message: TIMESHEET_PUBLIC_HOLIDAY_UNLINK_ERROR };
  }
  const holidayIds: bigint[] = [];
  for (const line of values.lines) {
    if (line.holidayId !== null && !holidayIds.includes(line.holidayId)) {
      holidayIds.push(line.holidayId);
    }
  }
  if (holidayIds.length === 0) return null;
  const isHolidayUser =
    values.userId !== null &&
    holidayIds.some((holidayId) =>
      (values.holidayUserIds.get(holidayId) ?? []).includes(values.userId as bigint),
    );
  if (!values.userHasHolidaysGroup && !isHolidayUser) {
    return { kind: 'user-error', message: TIMESHEET_LEAVE_UNLINK_ERROR };
  }
  return {
    kind: 'redirect',
    message: TIMESHEET_LEAVE_UNLINK_ERROR,
    action: getTimesheetRedirectAction({
      leaveFormViewId: values.leaveFormViewId,
      leaveTreeViewId: values.leaveTreeViewId,
      holidayIds,
    }),
  };
}

/**
 * `_check_can_write` (:46-51): without superuser rights a public holiday line
 * and a time off line are not writable.
 */
export function checkTimesheetWrite(values: {
  readonly su: boolean;
  readonly globalLeaveId: bigint | null;
  readonly holidayId: bigint | null;
}): string | null {
  if (!values.su && values.globalLeaveId !== null) {
    return TIMESHEET_PUBLIC_HOLIDAY_WRITE_ERROR;
  }
  if (!values.su && values.holidayId !== null) {
    return TIMESHEET_LEAVE_WRITE_ERROR;
  }
  return null;
}

/**
 * `_check_can_create` (:53-56): without superuser rights no line may be
 * created on a time off task.
 */
export function checkTimesheetCreate(values: {
  readonly su: boolean;
  readonly taskIsTimeoff: boolean;
}): string | null {
  if (!values.su && values.taskIsTimeoff) {
    return TIMESHEET_LEAVE_WRITE_ERROR;
  }
  return null;
}
