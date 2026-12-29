// Pure POS store decisions around cashier switching, selection, order
// assignment, price mode, opening control, payment edit and URL params.
// Source: odoo-old/addons/pos_hr/static/src/app/services/pos_store.js,
// utils/order_payment_validation.js.

import { filterEmployeesByPin } from './access';
import type { Id } from './types';

export interface CashierCandidateLike {
  readonly id: Id;
  readonly pinHash?: string | null;
}

export interface CashierCandidateInput<T extends CashierCandidateLike> {
  readonly employees: readonly T[];
  readonly currentCashierId?: Id | null;
  readonly pin?: string | false | null;
  readonly list: boolean;
}

export type CashierCandidateBranch = 'no-cashiers' | 'wrong-pin' | 'list' | 'single';

export interface CashierCandidateResolution<T> {
  readonly branch: CashierCandidateBranch;
  readonly allEmployees: readonly T[];
  readonly matches: readonly T[];
  readonly employee: T | null;
}

/**
 * PosStore.selectCashier (pos_store.js:106-153) candidate stage: remove the
 * logged cashier, filter by PIN hash when a PIN is given, then report "No
 * Cashiers", "Wrong PIN" or the selection popup branch, or the single match.
 */
export function resolveCashierCandidates<T extends CashierCandidateLike>(
  input: CashierCandidateInput<T>,
): CashierCandidateResolution<T> {
  const allEmployees = input.employees.filter(
    (employee) =>
      input.currentCashierId === null ||
      input.currentCashierId === undefined ||
      employee.id !== input.currentCashierId,
  );
  const pin = input.pin || '';
  const matches = filterEmployeesByPin(allEmployees, pin);
  if (matches.length === 0 && !pin) {
    return { branch: 'no-cashiers', allEmployees, matches, employee: null };
  }
  if (pin && matches.length === 0) {
    return { branch: 'wrong-pin', allEmployees, matches, employee: null };
  }
  if (matches.length > 1 || input.list) {
    return { branch: 'list', allEmployees, matches, employee: null };
  }
  return { branch: 'single', allEmployees, matches, employee: matches[0] ?? null };
}

export interface CashierSelectionEvaluationInput {
  readonly modulePosHr: boolean;
  readonly pin?: string | false | null;
  readonly employee: CashierCandidateLike | null | undefined;
  /** Result of the checkPin prompt when no PIN was provided. */
  readonly pinPromptVerified?: boolean;
  readonly login: boolean;
  readonly canLoginCashier: boolean;
  readonly currentScreen?: string | null;
}

export interface CashierSelectionEvaluation {
  readonly allowed: boolean;
  readonly setCashier: boolean;
  readonly markLoggedIn: boolean;
  readonly navigateToDefaultPage: boolean;
  readonly notifyWrongPin: boolean;
}

/**
 * PosStore.selectCashier (pos_store.js:134-173) final stage: a selected
 * employee with a PIN needs a verified PIN prompt when no PIN was typed, a
 * login must pass canLoginCashier, and a login from LoginScreen navigates to
 * the default page. Dialog, notification and router side effects are the
 * caller's.
 */
export function evaluateCashierSelection(
  input: CashierSelectionEvaluationInput,
): CashierSelectionEvaluation {
  const rejected = {
    allowed: false,
    setCashier: false,
    markLoggedIn: false,
    navigateToDefaultPage: false,
    notifyWrongPin: false,
  };
  if (!input.modulePosHr || !input.employee) return rejected;
  const requiresPinPrompt = !input.pin && Boolean(input.employee.pinHash);
  if (requiresPinPrompt && !input.pinPromptVerified) {
    return { ...rejected, notifyWrongPin: true };
  }
  let markLoggedIn = false;
  let setCashier = false;
  if (input.login) {
    if (!input.canLoginCashier) return rejected;
    markLoggedIn = true;
    setCashier = true;
  }
  return {
    allowed: true,
    setCashier,
    markLoggedIn,
    navigateToDefaultPage: Boolean(input.login && input.currentScreen === 'LoginScreen'),
    notifyWrongPin: false,
  };
}

export interface CashierSwitchInput {
  readonly hasEmployee: boolean;
  readonly allowSameCashier?: boolean;
  readonly isSameCashier?: boolean;
  readonly hasPin?: boolean;
  readonly needsPin?: boolean;
  readonly pinVerified?: boolean;
  readonly canLoginCashier: boolean;
}

/**
 * PosStore.setCashierFromBadge (pos_store.js:92-105): a badge employee can
 * switch when it is present, differs from the logged cashier unless allowed,
 * passes the PIN check when required, and can log in.
 */
export function canSwitchCashier(input: CashierSwitchInput): boolean {
  if (!input.hasEmployee) return false;
  if (!(input.allowSameCashier || !input.isSameCashier)) return false;
  if (input.hasPin && input.needsPin && !input.pinVerified) return false;
  return input.canLoginCashier;
}

/**
 * PosStore.setCashier (pos_store.js:75-77): leaving price mode when the new
 * cashier's role cannot edit prices.
 */
export function resolveNumpadModeAfterCashierChange(
  disablePriceButton: boolean,
  numpadMode: string,
): string {
  return disablePriceButton && numpadMode === 'price' ? 'quantity' : numpadMode;
}

/** PosStore.setCashier (pos_store.js:70-73): orders without lines are un-owned. */
export function shouldClaimEmptyOrder(orderLineCount: number): boolean {
  return orderLineCount === 0;
}

export interface OrderEmployeeAssignment {
  readonly assign: boolean;
  readonly employeeId: Id | null;
}

/**
 * PosStore.createNewOrder (pos_store.js:40-48) and
 * OrderPaymentValidation.validateOrder (order_payment_validation.js:5-11):
 * when module_pos_hr is on, new and validated orders take the logged cashier.
 */
export function resolveOrderEmployeeAssignment(
  modulePosHr: boolean,
  loggedCashierId: Id | null | undefined,
): OrderEmployeeAssignment {
  return modulePosHr
    ? { assign: true, employeeId: loggedCashierId ?? null }
    : { assign: false, employeeId: null };
}

export interface LoggedCashierRef {
  readonly id: Id;
  readonly modelName?: string | null;
}

/**
 * PosStore.addLineToCurrentOrder (pos_store.js:174-187): the order takes the
 * logged cashier when it is an hr.employee record; line vals clear employee_id.
 */
export function resolveNewLineOrderEmployeeAssignment(
  modulePosHr: boolean,
  loggedCashier: LoggedCashierRef | null | undefined,
): OrderEmployeeAssignment {
  if (modulePosHr && loggedCashier && loggedCashier.modelName === 'hr.employee') {
    return { assign: true, employeeId: loggedCashier.id };
  }
  return { assign: false, employeeId: null };
}

/**
 * PosStore.getSyncAllOrdersContext (pos_store.js:192-199): add the logged
 * cashier id to the context when the cashier exists.
 */
export function syncAllOrdersContext(
  parentContext: Readonly<Record<string, unknown>>,
  loggedCashierId: Id | null | undefined,
): Record<string, unknown> & { current_cashier_id?: Id } {
  const context: Record<string, unknown> & { current_cashier_id?: Id } = {
    ...parentContext,
  };
  if (loggedCashierId) context.current_cashier_id = loggedCashierId;
  return context;
}

/**
 * PosStore.shouldShowOpeningControl (pos_store.js:215-220): with
 * module_pos_hr the parent result is also gated on the employee being logged
 * in.
 */
export function shouldShowOpeningControlForModule(
  modulePosHr: boolean,
  parentShouldShow: boolean,
  hasLoggedIn: boolean,
): boolean {
  return modulePosHr ? parentShouldShow && hasLoggedIn : parentShouldShow;
}

/**
 * PosStore.canEditPayment (pos_store.js:221-226): with module_pos_hr only an
 * admin manager employee can edit a payment.
 */
export function canEditPaymentForModule(
  modulePosHr: boolean,
  parentCanEdit: boolean,
  employeeIsAdmin: boolean,
): boolean {
  return parentCanEdit && (!modulePosHr || employeeIsAdmin);
}

export interface LoginRedirectDecision {
  readonly skipUrlParams: boolean;
  readonly navigateTo: 'LoginScreen' | null;
}

/**
 * PosStore.handleUrlParams (pos_store.js:227-235): with module_pos_hr and no
 * cashier the URL params are skipped and the router goes to LoginScreen unless
 * already there.
 */
export function resolveLoginRedirect(
  modulePosHr: boolean,
  hasCashier: boolean,
  currentScreen: string | null | undefined,
): LoginRedirectDecision {
  if (!modulePosHr || hasCashier) {
    return { skipUrlParams: false, navigateTo: null };
  }
  return {
    skipUrlParams: true,
    navigateTo: currentScreen === 'LoginScreen' ? null : 'LoginScreen',
  };
}

export interface EmployeeBufferWrite {
  readonly model: 'pos.session';
  readonly ids: readonly [Id];
  readonly values: { readonly employee_id: Id };
}

/**
 * PosStore.setup online listener (pos_store.js:18-27): when online and a
 * session exists, each buffered employee is written as pos.session employee_id;
 * the buffer is always cleared afterwards.
 */
export function planEmployeeBufferFlush(
  bufferEmployeeIds: readonly Id[],
  sessionId: Id | null | undefined,
): { readonly writes: EmployeeBufferWrite[]; readonly clearBuffer: boolean } {
  const writes: EmployeeBufferWrite[] = [];
  if (sessionId) {
    for (const employeeId of bufferEmployeeIds) {
      writes.push({
        model: 'pos.session',
        ids: [sessionId],
        values: { employee_id: employeeId },
      });
    }
  }
  return { writes, clearBuffer: true };
}
