// Pure single-employee sales report, report.pos.order and daily sales wizard
// decisions.
// Source: odoo-old/addons/pos_hr/models/single_employee_sales_report.py,
// report/pos_order_report.py, wizard/pos_daily_sales_reports.py.

import type { Domain } from '@odoo/addon-mail';

import { uniqueIds } from './roles';
import type { Id } from './types';

function combineAnd(left: Domain, right: Domain): Domain {
  if (left.length === 0) return right;
  if (right.length === 0) return left;
  return ['&', ...left, ...right];
}

/**
 * report.pos_hr.single_employee_sales_report._get_domain
 * (single_employee_sales_report.py:11-17): add employee_id = employee filter
 * when an employee is selected.
 */
export function singleEmployeeReportDomain(
  baseDomain: Domain,
  employeeId: Id | false | null | undefined,
): Domain {
  if (!employeeId) return baseDomain;
  const filter: Domain = [['employee_id', '=', employeeId]];
  return combineAnd(baseDomain, filter);
}

/**
 * _prepare_get_sale_details_args_kwargs (single_employee_sales_report.py:19-22):
 * copy data.employee_id into the kwargs passed to get_sale_details.
 */
export function applySingleEmployeeReportArgs<TArgs, TKwargs extends Record<string, unknown>>(
  args: TArgs,
  kwargs: TKwargs,
  data: { readonly employee_id?: Id | null },
): { readonly args: TArgs; readonly kwargs: TKwargs & { employee_id: Id | null } } {
  return {
    args,
    kwargs: { ...kwargs, employee_id: data.employee_id ?? null },
  };
}

/**
 * get_sale_details (single_employee_sales_report.py:24-32): when a selected
 * employee exists, add employee_name to the report data. The employee search
 * and super call are the caller's.
 */
export function applySingleEmployeeReportName<T extends Record<string, unknown>>(
  data: T,
  employeeId: Id | false | null | undefined,
  employeeName: string | null | undefined,
): T & { employee_name?: string | null } {
  if (!employeeId) return data;
  return { ...data, employee_name: employeeName ?? null };
}

/** report.pos.order._select (report/pos_order_report.py:9-10). */
export function extendPosOrderReportSelect(baseSelect: string): string {
  return `${baseSelect},s.employee_id AS employee_id`;
}

/** report.pos.order._group_by (report/pos_order_report.py:12-13). */
export function extendPosOrderReportGroupBy(baseGroupBy: string): string {
  return `${baseGroupBy},s.employee_id`;
}

/** pos.daily.sales.reports.wizard.add_report_per_employee default (:9). */
export const DEFAULT_ADD_REPORT_PER_EMPLOYEE = true;

/**
 * _compute_employee_ids (wizard/pos_daily_sales_reports.py:18-23):
 * orders.mapped('employee_id').ids, unique non-null employee ids in order.
 */
export function computeWizardEmployeeIds(
  orders: readonly { readonly employeeId?: Id | null }[],
): Id[] {
  return uniqueIds(
    orders
      .map((order) => order.employeeId)
      .filter((employeeId): employeeId is Id => employeeId !== null && employeeId !== undefined),
  );
}

/**
 * _get_report_data (wizard/pos_daily_sales_reports.py:12-16): merge
 * employee_ids (empty unless add_report_per_employee) into the report data.
 */
export function wizardReportData<T extends Record<string, unknown>>(
  reportData: T,
  addReportPerEmployee: boolean,
  employeeIds: readonly Id[],
): T & { employee_ids: Id[] } {
  return {
    ...reportData,
    employee_ids: addReportPerEmployee ? uniqueIds(employeeIds) : [],
  };
}

/**
 * _onchange_pos_session_id (wizard/pos_daily_sales_reports.py:25-29): disable
 * add_report_per_employee when a session is set but it has no employees.
 */
export function shouldDisableAddReportPerEmployee(
  hasPosSession: boolean,
  employeeCount: number,
): boolean {
  return hasPosSession && employeeCount === 0;
}

export function resolveWizardAddReportOnchange(
  currentAddReportPerEmployee: boolean,
  hasPosSession: boolean,
  employeeCount: number,
): boolean {
  return shouldDisableAddReportPerEmployee(hasPosSession, employeeCount)
    ? false
    : currentAddReportPerEmployee;
}
