// Pure ports of the hr_fleet extension of hr.employee.
// Source: odoo-old/addons/hr_fleet/models/hr_employee.py
//   _compute_license_plate      :40-43
//   _search_license_plate       :45-51
//   _compute_employee_cars_count :53-59
//   _check_work_contact_id      :61-69
//   write (car partner sync)    :71-93
// Odoo cases: odoo-old/addons/hr_fleet/tests/test_hr_fleet_driver.py
// (test_driver_sync_with_employee, test_driver_sync_with_employee_without_contact).
// The window action (:18-38) is a view and the public-employee delegation
// (:96-106) is ORM plumbing; both stay out of scope.

/**
 * _compute_license_plate (:40-43): the space-joined license plates of the
 * employee's cars, skipping cars without a plate (Odoo filters the one2many
 * on the truthy field). An employee without plates gets the empty string,
 * which Odoo stores as False.
 */
export function computeLicensePlate(
  carLicensePlates: readonly (string | null | undefined)[],
): string {
  return carLicensePlates.filter((plate): plate is string => Boolean(plate)).join(' ');
}

/** An Odoo domain leaf in its `(field, operator, value)` form. */
export type LicensePlateDomainLeaf = readonly [field: string, operator: string, value: unknown];
/** An Odoo domain in prefix (Polish) notation. */
export type LicensePlateDomain = readonly (LicensePlateDomainLeaf | '&' | '|' | '!')[];

/**
 * The negative operators of Odoo 20 `Domain.NEGATIVE_OPERATORS`
 * (odoo/orm/domains.py:126-135).
 */
const NEGATIVE_OPERATORS: ReadonlySet<string> = new Set([
  'not any',
  'not any!',
  'not in',
  'not like',
  'not ilike',
  'not =like',
  'not =ilike',
  '!=',
]);

/**
 * Python's `False in value` uses equality: 0 == False, so a 0 in the list
 * counts, while '' does not.
 */
function containsFalse(value: unknown): boolean {
  if (!Array.isArray(value)) {
    return false;
  }
  return value.some((item) => item === false || item === 0);
}

/**
 * _search_license_plate (:45-51): a negative operator returns null, like
 * Odoo's NotImplemented; otherwise the domain searches car_ids.license_plate
 * and, for the `in` operator with a falsy value, also matches employees
 * without any car (the OR leaf `car_ids = False`). How the OR is serialized
 * is this port's prefix notation; the searched rows are Odoo's.
 */
export function searchLicensePlateDomain(
  operator: string,
  value: unknown,
): LicensePlateDomain | null {
  if (NEGATIVE_OPERATORS.has(operator)) {
    return null;
  }
  const domain: LicensePlateDomainLeaf = ['car_ids.license_plate', operator, value];
  if (operator === 'in' && containsFalse(value)) {
    return ['|', domain, ['car_ids', '=', false]];
  }
  return [domain];
}

export interface EmployeeCarsCountRow {
  /** The `driver_employee_id` group of the `_read_group` aggregate. */
  readonly driverEmployeeId: bigint;
  readonly count: number;
}

export interface EmployeeCarsCount {
  readonly employeeId: bigint;
  readonly count: number;
}

/**
 * _compute_employee_cars_count (:53-59): the assignation-log `_read_group`
 * rows keyed by driver employee; an employee without a row counts 0. The
 * domain (driver employee in self, driver partner in the work contacts) and
 * the group call are the caller's.
 */
export function computeEmployeeCarsCount(
  employeeIds: readonly bigint[],
  rows: readonly EmployeeCarsCountRow[],
): readonly EmployeeCarsCount[] {
  const counts = new Map(rows.map((row) => [row.driverEmployeeId, row.count]));
  return employeeIds.map((employeeId) => ({ employeeId, count: counts.get(employeeId) ?? 0 }));
}

/** _check_work_contact_id (:61-69): the Odoo ValidationError message. */
export const WORK_CONTACT_CAR_MESSAGE = 'Cannot remove address from employees with linked cars.';

export interface WorkContactEmployee {
  readonly employeeId: bigint;
  readonly workContactId: bigint | null;
}

export interface EmployeeCar {
  readonly carId: bigint;
  readonly driverEmployeeId: bigint | null;
  readonly futureDriverEmployeeId: bigint | null;
}

/**
 * _check_work_contact_id (:61-69): an employee without a work contact may not
 * keep a car assigned to them as driver employee. Returns Odoo's message or
 * null. The car search (`driver_employee_id in no_address.ids`) is the
 * caller's; every car passed here is matched against the address-less
 * employees.
 */
export function checkWorkContactId(
  employees: readonly WorkContactEmployee[],
  cars: readonly EmployeeCar[],
): string | null {
  const withoutAddress = new Set(
    employees.filter((employee) => !employee.workContactId).map((employee) => employee.employeeId),
  );
  return cars.some(
    (car) => car.driverEmployeeId !== null && withoutAddress.has(car.driverEmployeeId),
  )
    ? WORK_CONTACT_CAR_MESSAGE
    : null;
}

export interface WorkContactCarWrite {
  readonly carId: bigint;
  /** The Odoo field written on the car. */
  readonly field: 'driver_id' | 'future_driver_id';
  readonly partnerId: bigint | null;
}

export interface WorkContactCarSyncInput {
  readonly employeeId: bigint;
  /** The work contact before the employee write. */
  readonly oldWorkContactId: bigint | null;
  /** `vals['work_contact_id']`; null is Odoo's False. */
  readonly newWorkContactId: bigint | null;
  /** The cars found by driver or future driver employee; the search is the caller's. */
  readonly cars: readonly EmployeeCar[];
}

/**
 * The car part of `HrEmployee.write` (:71-93): when the work contact changes,
 * cars whose driver employee is this employee get the new partner as driver,
 * and cars whose future driver employee is this employee get it as future
 * driver. Odoo performs the driver filtered write first, then the future one.
 */
export function planWorkContactCarSync(
  input: WorkContactCarSyncInput,
): readonly WorkContactCarWrite[] {
  if (input.oldWorkContactId === input.newWorkContactId) {
    return [];
  }
  const writes: WorkContactCarWrite[] = [];
  for (const car of input.cars) {
    if (car.driverEmployeeId === input.employeeId) {
      writes.push({ carId: car.carId, field: 'driver_id', partnerId: input.newWorkContactId });
    }
  }
  for (const car of input.cars) {
    if (car.futureDriverEmployeeId === input.employeeId) {
      writes.push({
        carId: car.carId,
        field: 'future_driver_id',
        partnerId: input.newWorkContactId,
      });
    }
  }
  return writes;
}
