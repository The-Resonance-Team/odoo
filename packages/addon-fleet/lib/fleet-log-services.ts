// Pure port of Odoo 20 fleet.vehicle.log.services behavior.
// Source: odoo-old/addons/fleet/models/fleet_vehicle_log_services.py (pinned
// 67611077d3ee):
//   _check_service_dates   :46-53
//   _get_odometer          :55-59
//   _set_odometer          :61-70
//   create                 :72-80
// Recordsets, the ORM and DML stay in the caller: these functions only decide
// values or return the message Odoo would raise.

import { type CalendarDate, compareCalendarDates } from './dates';

// ---------------------------------------------------------------------------
// _check_service_dates (:46-53)
// ---------------------------------------------------------------------------

export const SERVICE_DATE_RANGE_MESSAGE = 'End date must be on or after the start date.';

export interface ServiceDateValues {
  readonly dateFrom: CalendarDate | null;
  readonly dateTo: CalendarDate | null;
}

/**
 * _check_service_dates: the SQL CHECK
 * `date_to IS NULL OR (date_from IS NOT NULL AND date_to >= date_from)`.
 * Returns the constraint message, or null when the pair passes. SQL NULL
 * semantics mean an unset end date always passes, and an unset start date
 * fails as soon as an end date is set.
 */
export function checkServiceDates(values: ServiceDateValues): string | null {
  if (values.dateTo === null) {
    return null;
  }
  if (values.dateFrom === null) {
    return SERVICE_DATE_RANGE_MESSAGE;
  }
  return compareCalendarDates(values.dateTo, values.dateFrom) >= 0
    ? null
    : SERVICE_DATE_RANGE_MESSAGE;
}

// ---------------------------------------------------------------------------
// _get_odometer (:55-59)
// ---------------------------------------------------------------------------

/**
 * _get_odometer: the value of the linked odometer log, 0 without a link.
 * The Odoo compute starts at 0 and copies `odometer_id.value` when set.
 */
export function computeServiceOdometer(odometerValue: number | null): number {
  return odometerValue ?? 0;
}

// ---------------------------------------------------------------------------
// _set_odometer (:61-70)
// ---------------------------------------------------------------------------

export const EMPTY_ODOMETER_MESSAGE = 'Emptying the odometer value of a vehicle is not allowed.';

export interface ServiceOdometerCreateInput {
  readonly odometer: number | null;
  readonly dateFrom: CalendarDate | null;
  readonly vehicleId: bigint;
  /** `fields.Date.context_today(record)` when the service has no start date. */
  readonly today: CalendarDate;
}

export interface ServiceOdometerCreateValues {
  readonly value: number;
  readonly date: CalendarDate;
  readonly vehicleId: bigint;
}

export type ServiceOdometerCreatePlan =
  | { readonly ok: true; readonly values: ServiceOdometerCreateValues }
  | { readonly ok: false; readonly message: string };

/**
 * _set_odometer: the odometer log to create for a service, or the UserError
 * message when the value is emptied. Python float truthiness counts only 0.0
 * as empty (NaN is truthy, as in Odoo); the date falls back to today.
 */
export function planServiceOdometerCreate(
  input: ServiceOdometerCreateInput,
): ServiceOdometerCreatePlan {
  const odometer = input.odometer;
  if (odometer === null || odometer === 0) {
    return { ok: false, message: EMPTY_ODOMETER_MESSAGE };
  }
  return {
    ok: true,
    values: { value: odometer, date: input.dateFrom ?? input.today, vehicleId: input.vehicleId },
  };
}

// ---------------------------------------------------------------------------
// create (:72-80)
// ---------------------------------------------------------------------------

export type ServiceValuesWithOdometer = { odometer?: number | null } & Record<string, unknown>;

/**
 * create: an empty odometer value is dropped from the values so no zero
 * odometer log is created. Odoo mutates the dicts in place; the port returns
 * a copy. NaN is kept (Python truthiness).
 */
export function normalizeServiceOdometerValues<T extends ServiceValuesWithOdometer>(
  vals: T,
): Omit<T, 'odometer'> & { odometer?: number } {
  if (vals.odometer === undefined || vals.odometer === null || vals.odometer === 0) {
    const { odometer: _odometer, ...rest } = vals;
    return rest;
  }
  return vals as Omit<T, 'odometer'> & { odometer?: number };
}
