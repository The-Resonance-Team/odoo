// Pure role-field exclusivity, employee load roles and access_right_plugin
// permission getters.
// Source: odoo-old/addons/pos_hr/models/pos_config.py:6-11,73-102,
// models/hr_employee.py:40-60, static/src/app/plugins/access_right_plugin.js.

import type { EmployeeRole, Id, UserRole } from './types';

export const POS_ROLE_FIELDS = [
  'supervised_employee_ids',
  'restrictive_employee_ids',
  'cashier_employee_ids',
  'manager_employee_ids',
] as const;
export type PosRoleField = (typeof POS_ROLE_FIELDS)[number];

export const POS_SETTINGS_ROLE_FIELDS = [
  'pos_supervised_employee_ids',
  'pos_restrictive_employee_ids',
  'pos_cashier_employee_ids',
  'pos_manager_employee_ids',
] as const;
export type PosSettingsRoleField = (typeof POS_SETTINGS_ROLE_FIELDS)[number];

export function uniqueIds(ids: readonly Id[]): Id[] {
  const seen = new Set<Id>();
  const result: Id[] = [];
  for (const id of ids) {
    if (!seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

export interface ExclusiveRoleInput<K extends string> {
  readonly roleField: K;
  readonly roleFields: readonly K[];
  readonly managerField: K;
  readonly roleSets: Readonly<Record<K, readonly Id[]>>;
  /** Employees whose user belongs to point_of_sale.group_pos_manager. */
  readonly posManagerEmployeeIds: readonly Id[];
}

/**
 * _pos_apply_exclusive_role (pos_config.py:73-86,
 * res_config_settings.py:36-49): role fields are mutually exclusive. For a
 * non-manager role, employees whose user is a POS manager are removed first;
 * then the remaining employees are dropped from every other role field.
 */
export function applyExclusiveRole<K extends string>(
  input: ExclusiveRoleInput<K>,
): Record<K, Id[]> {
  const managerSet = new Set(input.posManagerEmployeeIds);
  let employees = uniqueIds(input.roleSets[input.roleField] ?? []);
  if (input.roleField !== input.managerField) {
    employees = employees.filter((id) => !managerSet.has(id));
  }
  const employeeSet = new Set(employees);
  const result = {} as Record<K, Id[]>;
  for (const field of input.roleFields) {
    result[field] =
      field === input.roleField
        ? employees
        : uniqueIds(input.roleSets[field] ?? []).filter((id) => !employeeSet.has(id));
  }
  return result;
}

export interface EmployeeRoleInput {
  readonly employeeId: Id;
  /** Employees whose own user is in group_pos_manager. */
  readonly managerUserEmployeeIds?: readonly Id[];
  readonly supervisedEmployeeIds?: readonly Id[];
  readonly restrictiveEmployeeIds?: readonly Id[];
  readonly cashierEmployeeIds?: readonly Id[];
  readonly managerEmployeeIds?: readonly Id[];
}

export interface EmployeeRoleResult {
  readonly role: EmployeeRole;
  readonly userRole: UserRole;
}

/**
 * hr_employee._load_pos_data_read (models/hr_employee.py:40-60): the manager
 * group check wins (and also sets _user_role='admin'), then supervised,
 * cashier, restrictive and manager role membership in that order.
 */
export function computeEmployeeRole(input: EmployeeRoleInput): EmployeeRoleResult {
  const id = input.employeeId;
  const has = (ids?: readonly Id[]) => Boolean(ids?.includes(id));
  if (has(input.managerUserEmployeeIds)) return { role: 'manager', userRole: 'admin' };
  if (has(input.supervisedEmployeeIds)) return { role: 'supervised', userRole: null };
  if (has(input.cashierEmployeeIds)) return { role: 'cashier', userRole: null };
  if (has(input.restrictiveEmployeeIds)) return { role: 'restrictive', userRole: null };
  if (has(input.managerEmployeeIds)) return { role: 'manager', userRole: null };
  return { role: 'none', userRole: null };
}

export interface PosEmployeeLike {
  readonly id: Id;
  readonly userId?: Id | null;
}

export interface PosEmployeeFilterInput<T extends PosEmployeeLike> {
  readonly employees: readonly T[];
  readonly roleSets: {
    readonly supervisedEmployeeIds?: readonly Id[];
    readonly restrictiveEmployeeIds?: readonly Id[];
    readonly cashierEmployeeIds?: readonly Id[];
    readonly managerEmployeeIds?: readonly Id[];
  };
  readonly currentUserId?: Id | null;
}

/**
 * access_right_plugin.getPosEmployees (:39-52): employees referenced by any
 * of the four role lists, plus the employee whose user is the session user.
 */
export function filterPosEmployees<T extends PosEmployeeLike>(
  input: PosEmployeeFilterInput<T>,
): T[] {
  const roleIds = new Set<Id>([
    ...(input.roleSets.supervisedEmployeeIds ?? []),
    ...(input.roleSets.restrictiveEmployeeIds ?? []),
    ...(input.roleSets.cashierEmployeeIds ?? []),
    ...(input.roleSets.managerEmployeeIds ?? []),
  ]);
  const currentUserId = input.currentUserId;
  return input.employees.filter(
    (employee) =>
      roleIds.has(employee.id) ||
      (currentUserId !== null && currentUserId !== undefined && employee.userId === currentUserId),
  );
}

/**
 * access_right_plugin.hasEmployeeRole (:94-99): without module_pos_hr every
 * role check passes; otherwise the current cashier's _role must be listed.
 */
export function hasEmployeeRole(
  modulePosHr: boolean,
  role: EmployeeRole | null | undefined,
  allowedRoles: readonly EmployeeRole[],
): boolean {
  if (!modulePosHr) return true;
  return role !== null && role !== undefined && allowedRoles.includes(role);
}
