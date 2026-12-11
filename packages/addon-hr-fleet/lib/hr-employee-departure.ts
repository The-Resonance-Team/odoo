// Pure ports of the hr_fleet extension of hr.employee.departure.
// Source: odoo-old/addons/hr_fleet/models/hr_employee_departure.py
//   action_register   :9-12
//   _unassign_company_car :14-53
// Odoo case: odoo-old/addons/hr_fleet/tests/test_hr_fleet_driver.py
// (test_employee_departure_fleet).
// The searches, writes and message_post calls are the caller's; this plan
// returns what they would do.

import type { CalendarDate } from '@odoo/addon-hr';

export interface DepartureEmployee {
  readonly departureId: bigint;
  /** `employee_id.user_id.partner_id`. */
  readonly userPartnerId: bigint | null;
  /** `employee_id.work_contact_id`. */
  readonly workContactId: bigint | null;
  readonly departureDate: CalendarDate;
}

export interface DepartureAssignation {
  readonly assignationLogId: bigint;
  readonly driverId: bigint;
  readonly dateEnd: CalendarDate | null;
}

export interface DepartureVehicle {
  readonly vehicleId: bigint;
  readonly displayName: string;
  readonly driverId: bigint | null;
  readonly driverEmployeeId: bigint | null;
  readonly driverEmployeeName: string | null;
  readonly futureDriverId: bigint | null;
  readonly futureDriverEmployeeId: bigint | null;
  readonly futureDriverEmployeeName: string | null;
}

/**
 * Where Odoo posts a departure message: on the employee record
 * (`car.driver_employee_id` / `car.future_driver_employee_id`) or on the
 * vehicle's chatter (`car`).
 */
export type DepartureMessageRecipient = 'driverEmployee' | 'futureDriverEmployee' | 'vehicle';

export interface DepartureMessage {
  readonly vehicleId: bigint;
  readonly recipient: DepartureMessageRecipient;
  readonly body: string;
}

export interface DepartureAssignationEnd {
  readonly assignationLogId: bigint;
  readonly dateEnd: CalendarDate;
}

export interface DepartureUnassignPlan {
  /** The final date_end written on each touched assignation, in input order. */
  readonly assignationEnds: readonly DepartureAssignationEnd[];
  readonly freedVehicleIds: readonly bigint[];
  readonly freedFutureVehicleIds: readonly bigint[];
  readonly messages: readonly DepartureMessage[];
}

export interface DepartureUnassignInput {
  readonly departures: readonly DepartureEmployee[];
  readonly assignations: readonly DepartureAssignation[];
  readonly vehicles: readonly DepartureVehicle[];
}

function orderedUnique(ids: readonly (bigint | null)[]): bigint[] {
  const seen = new Set<bigint>();
  const result: bigint[] = [];
  for (const id of ids) {
    if (id !== null && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

function departureDrivers(departure: DepartureEmployee): bigint[] {
  // employee_id.user_id.partner_id | employee_id.work_contact_id; the
  // recordset order does not matter for the 'in' search.
  return orderedUnique([departure.userPartnerId, departure.workContactId]);
}

/**
 * _unassign_company_car (:14-53): for each departure, assignation logs of the
 * employee's partners that are open or end after the departure are closed on
 * the departure date; then every vehicle whose driver (or future driver) is
 * one of the employees' partners is freed, with the two chatter messages per
 * vehicle. Later departures see the date_end written by earlier ones, like
 * the sequential recordset loop.
 */
export function planDepartureUnassign(input: DepartureUnassignInput): DepartureUnassignPlan {
  const dateEnds = new Map(
    input.assignations.map((assignation) => [assignation.assignationLogId, assignation.dateEnd]),
  );
  for (const departure of input.departures) {
    const drivers = new Set(departureDrivers(departure));
    for (const assignation of input.assignations) {
      const dateEnd = dateEnds.get(assignation.assignationLogId) ?? null;
      if (
        drivers.has(assignation.driverId) &&
        (dateEnd === null || dateEnd > departure.departureDate)
      ) {
        dateEnds.set(assignation.assignationLogId, departure.departureDate);
      }
    }
  }
  const assignationEnds: DepartureAssignationEnd[] = [];
  for (const assignation of input.assignations) {
    const dateEnd = dateEnds.get(assignation.assignationLogId) ?? null;
    if (dateEnd !== null && dateEnd !== assignation.dateEnd) {
      assignationEnds.push({ assignationLogId: assignation.assignationLogId, dateEnd });
    }
  }

  const allDrivers = new Set<bigint>();
  for (const departure of input.departures) {
    for (const driver of departureDrivers(departure)) {
      allDrivers.add(driver);
    }
  }

  const freedVehicleIds: bigint[] = [];
  const freedFutureVehicleIds: bigint[] = [];
  const messages: DepartureMessage[] = [];
  for (const vehicle of input.vehicles) {
    if (vehicle.driverId !== null && allDrivers.has(vehicle.driverId)) {
      if (vehicle.driverEmployeeId !== null) {
        messages.push({
          vehicleId: vehicle.vehicleId,
          recipient: 'driverEmployee',
          body: `The vehicle ${vehicle.displayName} has been freed`,
        });
      }
      messages.push({
        vehicleId: vehicle.vehicleId,
        recipient: 'vehicle',
        body: `The vehicle has been freed due to the end of collaboration with ${vehicle.driverEmployeeName ?? 'False'}`,
      });
      freedVehicleIds.push(vehicle.vehicleId);
    }
    if (vehicle.futureDriverId !== null && allDrivers.has(vehicle.futureDriverId)) {
      if (vehicle.futureDriverEmployeeId !== null) {
        messages.push({
          vehicleId: vehicle.vehicleId,
          recipient: 'futureDriverEmployee',
          body: `Employee has been removed from ${vehicle.displayName} future driver list`,
        });
      }
      messages.push({
        vehicleId: vehicle.vehicleId,
        recipient: 'vehicle',
        body: `The future driver has been removed due to the end of collaboration with ${vehicle.futureDriverEmployeeName ?? 'False'}`,
      });
      freedFutureVehicleIds.push(vehicle.vehicleId);
    }
  }

  return { assignationEnds, freedVehicleIds, freedFutureVehicleIds, messages };
}
