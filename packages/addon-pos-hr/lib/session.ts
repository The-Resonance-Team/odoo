// Pure pos.session compute, aggregate, closing-control and cash-move helpers.
// Source: odoo-old/addons/pos_hr/models/pos_session.py.

import { uniqueIds } from './roles';
import type { Id } from './types';

export interface PosSessionLoadInput {
  readonly baseModels: readonly string[];
  readonly modulePosHr: boolean;
}

/**
 * pos_session._load_pos_data_models (models/pos_session.py:30-35): append
 * hr.employee to the loaded models when module_pos_hr is enabled.
 */
export function loadPosSessionModels(input: PosSessionLoadInput): string[] {
  return input.modulePosHr ? [...input.baseModels, 'hr.employee'] : [...input.baseModels];
}

/**
 * pos_session._compute_logged_employee_ids (models/pos_session.py:23-28):
 * add the session employee to the logged set if it is not there already.
 */
export function computeLoggedEmployeeIds(
  loggedEmployeeIds: readonly Id[],
  employeeId: Id | null | undefined,
): Id[] {
  const result = uniqueIds(loggedEmployeeIds);
  if (employeeId !== null && employeeId !== undefined && !result.includes(employeeId)) {
    result.push(employeeId);
  }
  return result;
}

export interface EmployeePaymentAmount {
  readonly employeeId?: Id | null;
  readonly employeeName?: string | null;
  readonly amount: number;
}

export interface EmployeeAmountSummary {
  readonly id: Id | 'others';
  readonly name: string;
  readonly amount: number;
}

function compareEmployeeAmount(left: EmployeeAmountSummary, right: EmployeeAmountSummary): number {
  const leftOthers = left.id === 'others' ? 1 : 0;
  const rightOthers = right.id === 'others' ? 1 : 0;
  if (leftOthers !== rightOthers) return leftOthers - rightOthers;
  if (left.name !== right.name) return left.name < right.name ? -1 : 1;
  return 0;
}

/**
 * pos_session._aggregate_payments_amounts_by_employee
 * (models/pos_session.py:49-63): group payments by employee, sum amounts,
 * key missing employees as 'others' with the translated "Others" label, and
 * sort so "Others" is always last, then by name.
 */
export function aggregatePaymentsAmountsByEmployee(
  payments: readonly EmployeePaymentAmount[],
  othersLabel = 'Others',
): EmployeeAmountSummary[] {
  const groups = new Map<Id | null, { id: Id | 'others'; name: string; amount: number }>();
  for (const payment of payments) {
    const employeeId = payment.employeeId ?? null;
    const existing = groups.get(employeeId);
    if (existing) {
      existing.amount += payment.amount;
      continue;
    }
    groups.set(employeeId, {
      id: employeeId ?? 'others',
      name: employeeId === null ? othersLabel : (payment.employeeName ?? ''),
      amount: payment.amount,
    });
  }
  return [...groups.values()].toSorted(compareEmployeeAmount);
}

export interface EmployeeMoveLine {
  readonly employeeId: Id;
  readonly employeeName: string;
  readonly amount: number;
}

/**
 * pos_session._aggregate_moves_by_employee (models/pos_session.py:65-74):
 * sum bank statement line amounts per employee and sort by descending amount.
 */
export function aggregateMovesByEmployee(
  lines: readonly EmployeeMoveLine[],
): EmployeeAmountSummary[] {
  const byEmployee = new Map<Id, EmployeeAmountSummary>();
  for (const line of lines) {
    const existing = byEmployee.get(line.employeeId);
    if (existing) {
      byEmployee.set(line.employeeId, {
        ...existing,
        amount: existing.amount + line.amount,
      });
      continue;
    }
    byEmployee.set(line.employeeId, {
      id: line.employeeId,
      name: line.employeeName,
      amount: line.amount,
    });
  }
  return [...byEmployee.values()].toSorted((left, right) => right.amount - left.amount);
}

export type PaymentMethodType = 'cash' | 'bank' | 'pay_later' | string;

export interface PaymentMethodLike {
  readonly id: Id;
  readonly type: PaymentMethodType;
}

export interface OrderPaymentLike {
  readonly paymentMethodId: Id;
  readonly paymentMethodType: PaymentMethodType;
}

/** First cash payment method of the session, or null (get_closing_control_data :81-82). */
export function selectDefaultCashMethodId(paymentMethods: readonly PaymentMethodLike[]): Id | null {
  return paymentMethods.find((method) => method.type === 'cash')?.id ?? null;
}

/** Orders' payments excluding pay_later methods (:80). */
export function filterClosedOrderPayments<T extends OrderPaymentLike>(payments: readonly T[]): T[] {
  return payments.filter((payment) => payment.paymentMethodType !== 'pay_later');
}

/** Default cash payments for the selected cash method, else none (:83). */
export function selectDefaultCashPayments<T extends OrderPaymentLike>(
  payments: readonly T[],
  defaultCashMethodId: Id | null,
): T[] {
  if (defaultCashMethodId === null) return [];
  return payments.filter((payment) => payment.paymentMethodId === defaultCashMethodId);
}

export interface NonCashPaymentGroup<T extends OrderPaymentLike> {
  readonly paymentMethodId: Id;
  readonly payments: T[];
}

/**
 * get_closing_control_data (:84-85): non-default payment methods in session
 * order, each with the orders' payments for that method (note Odoo groups
 * orders.payment_ids here, not the pay_later-filtered payments list).
 */
export function groupNonCashPaymentsByMethod<T extends OrderPaymentLike>(
  paymentMethods: readonly PaymentMethodLike[],
  allOrderPayments: readonly T[],
  defaultCashMethodId: Id | null,
): NonCashPaymentGroup<T>[] {
  const nonCash =
    defaultCashMethodId === null
      ? paymentMethods
      : paymentMethods.filter((method) => method.id !== defaultCashMethodId);
  return nonCash.map((method) => ({
    paymentMethodId: method.id,
    payments: allOrderPayments.filter((payment) => payment.paymentMethodId === method.id),
  }));
}

/** pos_session._get_cash_move_cashier_name (:101-102). */
export function cashMoveCashierName(
  employeeName: string | null | undefined,
  parentName: string | null | undefined,
): string | null {
  return employeeName ? employeeName : (parentName ?? null);
}

/** try_cash_in_out (:97): only a truthy employee_id is written on the line. */
export function cashInOutEmployeeId(kwargs: { readonly employee_id?: Id | null }): Id | null {
  return kwargs.employee_id ? kwargs.employee_id : null;
}
