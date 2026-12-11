// Pure ports of the hr_fleet extension of fleet.vehicle.
// Source: odoo-old/addons/hr_fleet/models/fleet_vehicle.py
//   _compute_driver_employee_id        :26-45
//   _compute_future_driver_employee_id :47-66
//   _update_create_write_vals          :68-104
//   write (close assignation log)      :112-122
//   write (unsubscribe partners)       :124-131
// Odoo cases: odoo-old/addons/hr_fleet/tests/test_hr_fleet_driver.py
// (test_driver_employee_multi_company, test_driver_employee_other_company,
// test_driver_sync_with_employee, test_change_driver_in_user_timezone).
// The window actions (:134-147) are views and stay out of scope.

import type { CalendarDate } from '@odoo/addon-hr';

export interface EmployeeGroupRow {
  /** `work_contact_id` of the `_read_group` group. */
  readonly partnerId: bigint;
  /** `company_id` of the group; Odoo groups an empty company as False. */
  readonly companyId: bigint | null;
  /** `id:recordset` aggregate, in recordset order. */
  readonly employeeIds: readonly bigint[];
}

export interface SelectDriverEmployeeInput {
  readonly rows: readonly EmployeeGroupRow[];
  /** `vehicle.driver_id` / `vehicle.future_driver_id` / `log.driver_id`. */
  readonly partnerId: bigint | null;
  /** `vehicle.company_id`; the assignation log reads it from `vehicle_id`. */
  readonly companyId: bigint | null;
}

function groupKey(partnerId: bigint, companyId: bigint | null): string {
  return `${partnerId}:${companyId ?? 'false'}`;
}

/**
 * _compute_driver_employee_id (:26-45) and _compute_future_driver_employee_id
 * (:47-66), also used by the assignation log compute
 * (fleet_vehicle_assignation_log.py:14-33): the employee whose work contact is
 * the driver partner, preferring the employee of the vehicle's company. The
 * partner-only map keeps the last group of a partner, like the dict
 * comprehension over `_read_group` rows, and the first employee of the group
 * is returned. With no partner Odoo's `in []` domain finds no group, so the
 * result is null.
 */
export function selectDriverEmployee(input: SelectDriverEmployeeInput): bigint | null {
  if (input.partnerId === null) {
    return null;
  }
  const byPartnerAndCompany = new Map<string, readonly bigint[]>();
  const byPartner = new Map<bigint, readonly bigint[]>();
  for (const row of input.rows) {
    byPartnerAndCompany.set(groupKey(row.partnerId, row.companyId), row.employeeIds);
    byPartner.set(row.partnerId, row.employeeIds);
  }
  const employees =
    byPartnerAndCompany.get(groupKey(input.partnerId, input.companyId)) ??
    byPartner.get(input.partnerId);
  return employees && employees.length > 0 ? employees[0] : null;
}

export interface DriverWriteVals {
  readonly driver_employee_id?: bigint | null;
  readonly driver_id?: bigint | null;
  readonly future_driver_employee_id?: bigint | null;
  readonly future_driver_id?: bigint | null;
}

export interface DriverWriteLookups {
  /** `hr.employee.browse(vals['driver_employee_id']).work_contact_id.id`. */
  readonly driverEmployeeWorkContactId?: bigint | null;
  /** `search([('work_contact_id', '=', vals['driver_id'])], limit=2)` ids. */
  readonly driverPartnerEmployeeIds?: readonly bigint[];
  readonly futureDriverEmployeeWorkContactId?: bigint | null;
  readonly futureDriverPartnerEmployeeIds?: readonly bigint[];
}

/**
 * _update_create_write_vals (:68-104): keeps the partner driver and the
 * employee driver in sync on create and write. An employee value wins and
 * copies the employee's work contact to the partner field; a partner value
 * copies back only when exactly one employee has that work contact (the
 * search is limited to 2). The browse and search results are inputs here.
 */
export function planDriverWriteVals(
  vals: DriverWriteVals,
  lookups: DriverWriteLookups,
): DriverWriteVals {
  const result: {
    driver_employee_id?: bigint | null;
    driver_id?: bigint | null;
    future_driver_employee_id?: bigint | null;
    future_driver_id?: bigint | null;
  } = { ...vals };

  if ('driver_employee_id' in vals) {
    result.driver_id = vals.driver_employee_id
      ? (lookups.driverEmployeeWorkContactId ?? null)
      : null;
  } else if ('driver_id' in vals) {
    const employeeIds = vals.driver_id ? (lookups.driverPartnerEmployeeIds ?? []) : [];
    result.driver_employee_id = employeeIds.length === 1 ? employeeIds[0] : null;
  }

  if ('future_driver_employee_id' in vals) {
    result.future_driver_id = vals.future_driver_employee_id
      ? (lookups.futureDriverEmployeeWorkContactId ?? null)
      : null;
  } else if ('future_driver_id' in vals) {
    const employeeIds = vals.future_driver_id ? (lookups.futureDriverPartnerEmployeeIds ?? []) : [];
    result.future_driver_employee_id = employeeIds.length === 1 ? employeeIds[0] : null;
  }

  return result;
}

export interface DriverUnassignVehicle {
  readonly vehicleId: bigint;
  /** `vehicle.driver_employee_id` before the write. */
  readonly driverEmployeeId: bigint | null;
  /** The `fleet.vehicle.assignation.log` records of the vehicle without date_end. */
  readonly openAssignationLogIds: readonly bigint[];
}

export interface DriverUnassignLogClose {
  readonly assignationLogId: bigint;
  readonly dateEnd: CalendarDate;
}

export interface DriverUnassignInput {
  /**
   * `vals['driver_employee_id']`: undefined when the key is absent, null for
   * Odoo's False, otherwise the new employee id.
   */
  readonly newDriverEmployeeId: bigint | null | undefined;
  readonly vehicles: readonly DriverUnassignVehicle[];
  /** `fields.Date.context_today(self)`; the caller resolves the timezone. */
  readonly today: CalendarDate;
}

/**
 * The assignation-log part of `FleetVehicle.write` (:112-122): clearing the
 * driver employee closes every open assignation log of each vehicle that had
 * a driver employee, on the context today.
 */
export function planDriverUnassignLogClose(
  input: DriverUnassignInput,
): readonly DriverUnassignLogClose[] {
  if (input.newDriverEmployeeId !== null) {
    return [];
  }
  const closes: DriverUnassignLogClose[] = [];
  for (const vehicle of input.vehicles) {
    if (!vehicle.driverEmployeeId) {
      continue;
    }
    for (const assignationLogId of vehicle.openAssignationLogIds) {
      closes.push({ assignationLogId, dateEnd: input.today });
    }
  }
  return closes;
}

export interface DriverUnsubscribeVehicle {
  readonly vehicleId: bigint;
  /** `vehicle.driver_employee_id` before the write. */
  readonly driverEmployeeId: bigint | null;
  /** `vehicle.driver_id.ids`. */
  readonly driverPartnerIds: readonly bigint[];
  /** `vehicle.driver_employee_id.user_id.partner_id.id`, when both exist. */
  readonly driverUserPartnerId: bigint | null;
}

export interface DriverUnsubscribe {
  readonly vehicleId: bigint;
  readonly partnerIds: readonly bigint[];
}

export interface DriverUnsubscribeInput {
  /** Same three-state value as in `DriverUnassignInput`. */
  readonly newDriverEmployeeId: bigint | null | undefined;
  readonly vehicles: readonly DriverUnsubscribeVehicle[];
}

/**
 * The unsubscribe part of `FleetVehicle.write` (:124-131): when the driver
 * employee changes, the old driver partner and the old employee's user
 * partner are unsubscribed from the vehicle chatter. Odoo appends without
 * deduplicating.
 */
export function computeUnsubscribePartnerIds(
  input: DriverUnsubscribeInput,
): readonly DriverUnsubscribe[] {
  if (input.newDriverEmployeeId === undefined) {
    return [];
  }
  const unsubscribes: DriverUnsubscribe[] = [];
  for (const vehicle of input.vehicles) {
    if (
      vehicle.driverEmployeeId === null ||
      vehicle.driverEmployeeId === input.newDriverEmployeeId
    ) {
      continue;
    }
    const partnerIds = [...vehicle.driverPartnerIds];
    if (vehicle.driverUserPartnerId !== null) {
      partnerIds.push(vehicle.driverUserPartnerId);
    }
    unsubscribes.push({ vehicleId: vehicle.vehicleId, partnerIds });
  }
  return unsubscribes;
}
