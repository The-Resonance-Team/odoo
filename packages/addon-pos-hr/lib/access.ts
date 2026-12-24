// Pure employee credentials, PIN/barcode lookup and POS employee loading.
// Source: odoo-old/addons/pos_hr/models/hr_employee.py:31-77 and
// static/src/app/plugins/access_right_plugin.js:11-99.

import { createHash } from 'node:crypto';

import { computeEmployeeRole, type EmployeeRoleResult } from './roles';
import type { EmployeeRole, Id, UserRole } from './types';

export interface EmployeeCredentialSource {
  readonly id: Id;
  readonly barcode?: string | null;
  readonly pin?: string | null;
}

export interface HashedEmployeeCredentials {
  readonly id: Id;
  readonly barcode: string | null;
  readonly pin: string | null;
}

/** Python hashlib.sha1(value.encode('utf8')).hexdigest(), also JS Sha1.hash. */
export function sha1Hex(value: string): string {
  return createHash('sha1').update(value, 'utf8').digest('hex');
}

/** Odoo's False for an empty credential; the port uses null. */
export function hashCredentialValue(value: string | null | undefined): string | null {
  return value ? sha1Hex(value) : null;
}

/**
 * hr_employee.get_barcodes_and_pin_hashed (models/hr_employee.py:67-77):
 * barcode and pin are replaced by their SHA-1 hex digest when set, otherwise
 * False (null). The access check and record rules around the search are the
 * caller's.
 */
export function hashEmployeeCredentials(
  employees: readonly EmployeeCredentialSource[],
): HashedEmployeeCredentials[] {
  return employees.map((employee) => ({
    id: employee.id,
    barcode: hashCredentialValue(employee.barcode),
    pin: hashCredentialValue(employee.pin),
  }));
}

/** The final PIN comparison in access_right_plugin.checkPin (:11-34). */
export function verifyEmployeePin(
  employeePinHash: string | null | undefined,
  inputPin: string | null | undefined,
): boolean {
  if (!inputPin || !employeePinHash) return false;
  return employeePinHash === sha1Hex(inputPin);
}

export interface EmployeePinLike {
  readonly pinHash?: string | null;
}

/**
 * access_right_plugin.getEmployeeByPinCode (:53-59): without a code every
 * employee passes; with a code, employees whose _pin equals SHA-1(code).
 */
export function filterEmployeesByPin<T extends EmployeePinLike>(
  employees: readonly T[],
  code: string | null | undefined,
): T[] {
  if (!code) return [...employees];
  const hash = sha1Hex(code);
  return employees.filter((employee) => employee.pinHash === hash);
}

export interface EmployeeBarcodeLike {
  readonly barcodeHash?: string | null;
}

/** access_right_plugin.getEmployeeByBarcode (:60-62). */
export function findEmployeeByBarcode<T extends EmployeeBarcodeLike>(
  employees: readonly T[],
  code: string,
): T | undefined {
  const hash = sha1Hex(code);
  return employees.find((employee) => employee.barcodeHash === hash);
}

export interface EmployeeLoadAccessInput {
  readonly employeeId: Id;
  readonly managerUserEmployeeIds?: readonly Id[];
  readonly supervisedEmployeeIds?: readonly Id[];
  readonly restrictiveEmployeeIds?: readonly Id[];
  readonly cashierEmployeeIds?: readonly Id[];
  readonly managerEmployeeIds?: readonly Id[];
  readonly barcode?: string | null;
  readonly pin?: string | null;
}

export interface EmployeeLoadAccess extends EmployeeRoleResult {
  readonly barcodeHash: string | null;
  readonly pinHash: string | null;
}

/**
 * hr_employee._load_pos_data_read (models/hr_employee.py:31-65): assigns the
 * _role/_user_role decision and the hashed _barcode/_pin fields for one
 * employee. Reading records, access bypass and the public fallback are the
 * caller's.
 */
export function computeEmployeeLoadAccess(input: EmployeeLoadAccessInput): EmployeeLoadAccess {
  const role = computeEmployeeRole(input);
  return {
    role: role.role,
    userRole: role.userRole,
    barcodeHash: hashCredentialValue(input.barcode),
    pinHash: hashCredentialValue(input.pin),
  };
}

/** Session storage key used by access_right_plugin._getConnectedCashier. */
export function connectedCashierStorageKey(configId: Id): string {
  return `connected_cashier_${configId}`;
}

export interface CashierEmployeeLike {
  readonly id: Id;
}

/**
 * access_right_plugin._getConnectedCashier (:84-93): Number(sessionStorage
 * value) selects an hr.employee record when truthy and loaded, else false
 * (null in the port). Session storage I/O is the caller's.
 */
export function selectConnectedCashier<T extends CashierEmployeeLike>(
  storedValue: string | number | null | undefined,
  employees: readonly T[],
): T | null {
  const cashierId = Number(storedValue);
  if (!cashierId) return null;
  return employees.find((employee) => Number(employee.id) === cashierId) ?? null;
}
