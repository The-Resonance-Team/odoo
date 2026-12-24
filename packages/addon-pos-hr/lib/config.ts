// Pure pos.config / res.config.settings / res.partner / hr.employee
// configuration decisions.
// Source: odoo-old/addons/pos_hr/models/pos_config.py,
// models/res_config_settings.py, models/res_partner.py,
// models/hr_employee.py:79-125.

import type { Domain } from '@odoo/addon-mail';

import { POS_ROLE_FIELDS, type PosRoleField, uniqueIds } from './roles';
import type { Id } from './types';

function combineAnd(left: Domain, right: Domain): Domain {
  if (left.length === 0) return right;
  if (right.length === 0) return left;
  return ['&', ...left, ...right];
}

function combineOr(left: Domain, right: Domain): Domain {
  if (left.length === 0) return left;
  if (right.length === 0) return right;
  return ['|', ...left, ...right];
}

export interface EmployeeDomainInput {
  readonly userId: Id;
  readonly roleEmployeeIds: readonly Id[];
  readonly companyDomain?: Domain;
}

/**
 * pos_config._employee_domain (models/pos_config.py:104-110): the company
 * domain AND (employee.user_id = user OR employee in any role list).
 */
export function buildEmployeeDomain(input: EmployeeDomainInput): Domain {
  const allowed: Domain = [
    '|',
    ['user_id', '=', input.userId],
    ['id', 'in', uniqueIds(input.roleEmployeeIds)],
  ];
  return combineAnd(input.companyDomain ?? [], allowed);
}

export interface PartnerWorkContactDomainInput {
  readonly baseDomain: Domain;
  readonly modulePosHr: boolean;
  readonly workContactIds: readonly Id[];
}

/**
 * res_partner._load_pos_data_domain (models/res_partner.py:10-21): when the
 * module is enabled and employees have work contacts, OR the base domain with
 * id in those work contacts.
 */
export function buildPartnerWorkContactDomain(input: PartnerWorkContactDomainInput): Domain {
  if (!input.modulePosHr || input.workContactIds.length === 0) return input.baseDomain;
  const contacts: Domain = [['id', 'in', uniqueIds(input.workContactIds)]];
  return combineOr(input.baseDomain, contacts);
}

export interface ManagerGroupUser {
  readonly id: Id;
  readonly name: string;
  readonly login: string;
  readonly companyIds: readonly Id[];
  readonly employeeId?: Id | null;
}

function compareUserOrder(left: ManagerGroupUser, right: ManagerGroupUser): number {
  if (left.name !== right.name) return left.name < right.name ? -1 : 1;
  if (left.login !== right.login) return left.login < right.login ? -1 : 1;
  return 0;
}

/** Users of the POS manager group that belong to the config's company. */
function companyManagerUsers(
  groupUsers: readonly ManagerGroupUser[],
  companyId: Id,
): ManagerGroupUser[] {
  return groupUsers.filter((user) => user.companyIds.includes(companyId));
}

/**
 * pos_config.write (:49-60): manager_employee_ids is filled with the employees
 * of POS manager users in the config company. Without any employee, the first
 * user sorted by name/login without an employee must be given one by the
 * caller (action_create_employee).
 */
export function resolveManagerEmployees(input: {
  readonly companyId: Id;
  readonly groupUsers: readonly ManagerGroupUser[];
  readonly currentManagerEmployeeIds?: readonly Id[];
  readonly preserveCurrent?: boolean;
}): {
  readonly allowedEmployeeIds: readonly Id[];
  readonly employeeToCreateForUserId: Id | null;
} {
  const users = companyManagerUsers(input.groupUsers, input.companyId);
  let allowed = uniqueIds(
    users
      .map((user) => user.employeeId)
      .filter((employeeId): employeeId is Id => employeeId !== null && employeeId !== undefined),
  );
  let employeeToCreateForUserId: Id | null = null;
  if (allowed.length === 0 && users.length > 0) {
    const target = users
      .filter((user) => user.employeeId === null || user.employeeId === undefined)
      .toSorted(compareUserOrder)[0];
    if (target) employeeToCreateForUserId = target.id;
  }
  if (input.preserveCurrent) {
    allowed = uniqueIds([...allowed, ...(input.currentManagerEmployeeIds ?? [])]);
  }
  return { allowedEmployeeIds: allowed, employeeToCreateForUserId };
}

/** res_config_settings.create (:32): managers of the config company only. */
export function selectManagerEmployeeIdsForCompany(
  groupUsers: readonly ManagerGroupUser[],
  companyId: Id,
): Id[] {
  return uniqueIds(
    companyManagerUsers(groupUsers, companyId)
      .map((user) => user.employeeId)
      .filter((employeeId): employeeId is Id => employeeId !== null && employeeId !== undefined),
  );
}

export interface PosConfigWriteInput {
  readonly vals: Readonly<Record<string, unknown>>;
  readonly allowedEmployeeIds: readonly Id[];
  readonly currentManagerEmployeeIds: readonly Id[];
  readonly isSuperuser: boolean;
}

export interface PosConfigWritePlan {
  /** Written as the normal user after role fields are moved out. */
  readonly writeVals: Record<string, unknown>;
  /** Written with sudo (when not already superuser). */
  readonly sudoVals: Record<string, unknown>;
}

/**
 * pos_config.write (models/pos_config.py:41-71): preserve current manager
 * employees when manager_employee_ids is absent, append link commands for the
 * allowed managers, copy the input vals (never mutate them), and move list-of-
 * command role fields into a separate sudo write when not superuser.
 */
export function planPosConfigWrite(input: PosConfigWriteInput): PosConfigWritePlan {
  const hasManagerField = Object.prototype.hasOwnProperty.call(input.vals, 'manager_employee_ids');
  const rawExisting = input.vals.manager_employee_ids;
  const existingManagerCommands = Array.isArray(rawExisting) ? [...rawExisting] : [];
  const writeVals: Record<string, unknown> = {
    ...input.vals,
    manager_employee_ids: existingManagerCommands,
  };
  const preserveCurrent = !hasManagerField;
  const managers = uniqueIds([
    ...input.allowedEmployeeIds,
    ...(preserveCurrent ? input.currentManagerEmployeeIds : []),
  ]);
  writeVals.manager_employee_ids = [
    ...existingManagerCommands,
    ...managers.map((id) => [4, id] as const),
  ];
  const sudoVals: Record<string, unknown> = {};
  if (!input.isSuperuser) {
    for (const field of POS_ROLE_FIELDS) {
      const value = writeVals[field];
      if (Array.isArray(value) && value.every((command) => Array.isArray(command))) {
        sudoVals[field] = value;
        delete writeVals[field];
      }
    }
  }
  return { writeVals, sudoVals };
}

/**
 * res_config_settings.create (models/res_config_settings.py:26-34): when a
 * pos_config_id is set, append link commands for its POS-manager employees to
 * pos_manager_employee_ids. The input vals are not mutated.
 */
export function planSettingsCreateVals(
  vals: Readonly<Record<string, unknown>>,
  managerEmployeeIds: readonly Id[],
): Record<string, unknown> {
  if (!vals.pos_config_id) return { ...vals };
  const existing = Array.isArray(vals.pos_manager_employee_ids)
    ? vals.pos_manager_employee_ids
    : [];
  return {
    ...vals,
    pos_manager_employee_ids: [...existing, ...managerEmployeeIds.map((id) => [4, id] as const)],
  };
}
