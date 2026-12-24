// Pure hr.employee cleanup and unlink guard for pos.config role fields.
// Source: odoo-old/addons/pos_hr/models/hr_employee.py:79-125.

import { POS_ROLE_FIELDS, type PosRoleField } from './roles';
import type { Id } from './types';

export interface EmployeePosConfigSnapshot {
  readonly id: Id;
  readonly name: string;
  readonly companyId: Id | null;
  readonly modulePosHr: boolean;
  readonly hasCurrentSession: boolean;
  readonly roleSets: Readonly<Record<PosRoleField, readonly Id[]>>;
}

export interface EmployeeCleanupWriteVals {
  readonly active?: boolean;
  readonly company_id?: Id | { readonly id: Id } | null;
}

function hasOwn(vals: EmployeeCleanupWriteVals, key: keyof EmployeeCleanupWriteVals): boolean {
  return Object.prototype.hasOwnProperty.call(vals, key);
}

function cleanupCompanyFilterActive(vals: EmployeeCleanupWriteVals): boolean {
  return vals.active === undefined ? true : Boolean(vals.active);
}

/**
 * hr_employee.write (models/hr_employee.py:103-110) skip conditions: the write
 * is unrelated to active/company_id, or active stays truthy without a company
 * change.
 */
export function shouldSkipEmployeePosCleanup(vals: EmployeeCleanupWriteVals): boolean {
  const writesActive = hasOwn(vals, 'active');
  const writesCompany = hasOwn(vals, 'company_id');
  if (!writesActive && !writesCompany) return true;
  if (cleanupCompanyFilterActive(vals) && !writesCompany) return true;
  return false;
}

function targetCompanyId(vals: EmployeeCleanupWriteVals): Id | null {
  const value = vals.company_id;
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return value.id;
  return value;
}

export interface EmployeeConfigCleanup {
  readonly configId: Id;
  readonly vals: Partial<Record<PosRoleField, readonly (readonly [3, Id, 0])[]>>;
}

/**
 * hr_employee.write (:103-125): when archiving or changing company, remove the
 * employee from every role field of configs that still reference it. When
 * active stays truthy, only configs of a different company are cleaned.
 * Returns the per-config write plan; the writes and sudo are the caller's.
 */
export function planEmployeeConfigCleanup(input: {
  readonly employeeIds: readonly Id[];
  readonly vals: EmployeeCleanupWriteVals;
  readonly configs: readonly EmployeePosConfigSnapshot[];
}): EmployeeConfigCleanup[] {
  if (shouldSkipEmployeePosCleanup(input.vals)) return [];
  const employeeIds = new Set(input.employeeIds);
  const companyFilter = cleanupCompanyFilterActive(input.vals);
  const companyId = targetCompanyId(input.vals);
  const plan: EmployeeConfigCleanup[] = [];
  for (const config of input.configs) {
    if (companyFilter && config.companyId === companyId) continue;
    const vals: Partial<Record<PosRoleField, readonly (readonly [3, Id, 0])[]>> = {};
    for (const field of POS_ROLE_FIELDS) {
      const removed = (config.roleSets[field] ?? []).filter((id) => employeeIds.has(id));
      if (removed.length > 0) {
        vals[field] = removed.map((id) => [3, id, 0] as const);
      }
    }
    if (Object.keys(vals).length > 0) plan.push({ configId: config.id, vals });
  }
  return plan;
}

export interface EmployeeUnlinkCheck {
  readonly allowed: boolean;
  readonly linkedConfigIds: readonly Id[];
  readonly message: string | null;
}

/**
 * hr_employee._unlink_except_active_pos_session (models/hr_employee.py:79-101):
 * an employee used by a pos.config with module_pos_hr and a current session
 * cannot be deleted; the caller raises the returned message.
 */
export function checkEmployeeUnlink(
  employeeId: Id,
  employeeName: string,
  configs: readonly EmployeePosConfigSnapshot[],
): EmployeeUnlinkCheck {
  const linked = configs.filter(
    (config) =>
      config.modulePosHr &&
      config.hasCurrentSession &&
      POS_ROLE_FIELDS.some((field) => (config.roleSets[field] ?? []).includes(employeeId)),
  );
  if (linked.length === 0) {
    return { allowed: true, linkedConfigIds: [], message: null };
  }
  const configList = linked.map((config) => config.name).join(', ');
  const message =
    'You cannot delete an employee that may be used in an active PoS session. ' +
    'Close the session(s) first:\n' +
    `Employee: ${employeeName}\nPoS Config(s): ${configList}`;
  return {
    allowed: false,
    linkedConfigIds: linked.map((config) => config.id),
    message,
  };
}
