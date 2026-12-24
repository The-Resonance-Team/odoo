// Pure cashier name, cash-move, closing authority, order-details and cashier
// selection-popup helpers.
// Source: odoo-old/addons/pos_hr/models/pos_order.py, pos_payment.py,
// pos_order_receipt.py; static/src/app/components/navbar/cashier_name,
// components/popups/cash_move_popup, components/popups/closing_popup,
// components/popups/cashier_selection_popup, screens/order_details_dialog.js,
// models/pos_order.js.

import type { EmployeeRole, Id, UserRole } from './types';

export interface CashierNameInput {
  readonly hasEmployee: boolean;
  readonly employeeName?: string | null;
  readonly userName?: string | null;
}

/**
 * pos_order._compute_cashier (models/pos_order.py:12-18) and the identical
 * pos_payment._compute_cashier (models/pos_payment.py:9-16): employee name if
 * an employee is set, else the user name.
 */
export function computeCashierName(input: CashierNameInput): string | null {
  return input.hasEmployee ? (input.employeeName ?? null) : (input.userName ?? null);
}

export interface PosLogCashierInput {
  /** Employee found via the current_cashier_id context key, if it exists. */
  readonly currentCashier?: { readonly name: string | null } | null;
  /** The session employee, if set. */
  readonly sessionEmployee?: { readonly name: string | null } | null;
  readonly orderCashier?: string | null;
}

/**
 * pos_order._prepare_pos_log (models/pos_order.py:20-27): the context cashier
 * wins when the employee exists, else the session employee name, else the
 * order cashier. Formatting the Markup body is the caller's.
 */
export function resolvePosLogCashier(input: PosLogCashierInput): string | null {
  if (input.currentCashier) return input.currentCashier.name;
  if (input.sessionEmployee) return input.sessionEmployee.name;
  return input.orderCashier ?? null;
}

/**
 * pos_order_receipt._order_receipt_generate_cashier_name
 * (models/pos_order_receipt.py:9-10): first space-separated word of the
 * order cashier, else the parent name.
 */
export function receiptCashierName(
  cashier: string | null | undefined,
  parentName: string | null | undefined,
): string | null {
  if (!cashier) return parentName ?? null;
  return cashier.split(' ')[0] ?? '';
}

/**
 * PosOrder.getCashierName (models/pos_order.js:6-8): first space-separated
 * word of the employee name; an empty result falls back to the parent getter.
 */
export function posOrderCashierName(
  employeeName: string | null | undefined,
  parentName: string,
): string {
  const first = employeeName?.split(' ').at(0);
  return first || parentName;
}

export interface CashMovePartnerInput {
  readonly modulePosHr: boolean;
  readonly cashierWorkContactId?: Id | null;
  readonly parentPartnerId: Id | null;
}

/**
 * CashMovePopup.partnerId (cash_move_popup.js:12-16): with module_pos_hr the
 * cashier's work contact id, falling back to the parent partner when absent.
 */
export function resolveCashMovePartnerId(input: CashMovePartnerInput): Id | null {
  if (!input.modulePosHr) return input.parentPartnerId;
  return input.cashierWorkContactId ?? input.parentPartnerId;
}

export interface CashInOutExtraParams {
  readonly [key: string]: unknown;
  readonly employee_id?: Id;
}

/**
 * CashMovePopup._getCashInOutExtraParams (cash_move_popup.js:5-11): with
 * module_pos_hr the logged cashier id is sent as employee_id.
 */
export function cashInOutExtraParams(
  parentParams: Readonly<Record<string, unknown>>,
  modulePosHr: boolean,
  loggedCashierId: Id | null | undefined,
): CashInOutExtraParams {
  if (modulePosHr && loggedCashierId !== null && loggedCashierId !== undefined) {
    return { ...parentParams, employee_id: loggedCashierId };
  }
  return { ...parentParams };
}

export interface ClosingAuthorityInput {
  readonly modulePosHr: boolean;
  readonly cashierRole?: EmployeeRole | null;
  readonly cashierUserRole?: UserRole;
  readonly allowedDifference: boolean;
  readonly parentAuthority: boolean;
}

/**
 * ClosePosPopup.hasUserAuthority (closing_popup.js:5-14): without
 * module_pos_hr the parent result; with it, a truly admin manager or an
 * allowed cash difference.
 */
export function hasClosingAuthority(input: ClosingAuthorityInput): boolean {
  if (!input.modulePosHr) return input.parentAuthority;
  const isAdminManager = input.cashierRole === 'manager' && input.cashierUserRole === 'admin';
  return isAdminManager || input.allowedDifference;
}

export interface CashierAvatarInput {
  readonly modulePosHr: boolean;
  readonly cashierId?: Id | null;
  readonly parentAvatar: string;
}

/**
 * CashierName.avatar (cashier_name.js:6-15): the hr.employee.public avatar URL
 * when module_pos_hr is on and a cashier id exists, else the parent avatar.
 */
export function computeCashierAvatar(input: CashierAvatarInput): string {
  if (!input.modulePosHr) return input.parentAvatar;
  if (input.cashierId === null || input.cashierId === undefined) return '';
  return `/web/image/hr.employee.public/${input.cashierId}/avatar_128`;
}

/**
 * CashierName.cssClass (cashier_name.js:17-22): { oe_status: true } when
 * module_pos_hr is on, else the parent css class.
 */
export function computeCashierCssClass(
  modulePosHr: boolean,
  parentCssClass: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  return modulePosHr ? { oe_status: true } : parentCssClass;
}

export interface OrderDetailField {
  readonly id: string;
  readonly value?: unknown;
  readonly condition?: boolean;
  readonly [key: string]: unknown;
}

/**
 * OrderDetailsDialog.getOrderFields (order_details_dialog.js:5-18): the
 * served_by field takes the order employee name when an employee is set.
 * Returns a new array/field object instead of mutating the parent fields.
 */
export function applyOrderDetailsEmployee<T extends OrderDetailField>(
  fields: readonly T[],
  employee: { readonly name?: string | null } | null | undefined,
): T[] {
  if (!employee) return [...fields];
  return fields.map((field) => {
    if (field.id !== 'served_by') return field;
    const name = employee.name ?? null;
    return { ...field, value: name, condition: Boolean(employee.name) };
  });
}

export const DEFAULT_CASHIER_SELECTION_LIMIT = 5;

/**
 * CashierSelectionPopup.displayableOptions
 * (cashier_selection_popup.js:20-23): all employees once showAll is set,
 * otherwise the first initialLimit (default 5).
 */
export function getDisplayableCashierOptions<T>(
  employees: readonly T[],
  showAll: boolean,
  initialLimit = DEFAULT_CASHIER_SELECTION_LIMIT,
): T[] {
  return showAll ? [...employees] : employees.slice(0, initialLimit);
}

/**
 * CashierSelectionPopup.displayMoreButton
 * (cashier_selection_popup.js:32-34): shown only when collapsed and there are
 * more employees than initialLimit.
 */
export function hasMoreCashierOptions(
  employeeCount: number,
  showAll: boolean,
  initialLimit = DEFAULT_CASHIER_SELECTION_LIMIT,
): boolean {
  return !showAll && employeeCount > initialLimit;
}
