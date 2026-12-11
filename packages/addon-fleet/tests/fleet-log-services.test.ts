import { describe, expect, test } from 'bun:test';
import {
  checkServiceDates,
  computeServiceOdometer,
  EMPTY_ODOMETER_MESSAGE,
  normalizeServiceOdometerValues,
  planServiceOdometerCreate,
  SERVICE_DATE_RANGE_MESSAGE,
} from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/fleet_vehicle_log_services.py
// (pinned 67611077d3ee). Odoo has no unit test for these computes; the
// expected values are transcribed from the source.

describe('checkServiceDates (_check_service_dates, :46-53)', () => {
  test('no end date always passes', () => {
    expect(checkServiceDates({ dateFrom: null, dateTo: null })).toBeNull();
    expect(checkServiceDates({ dateFrom: '2026-01-01', dateTo: null })).toBeNull();
  });

  test('an end on or after the start passes', () => {
    expect(checkServiceDates({ dateFrom: '2026-01-01', dateTo: '2026-01-01' })).toBeNull();
    expect(checkServiceDates({ dateFrom: '2026-01-01', dateTo: '2026-02-01' })).toBeNull();
  });

  test('an end before the start is rejected', () => {
    expect(checkServiceDates({ dateFrom: '2026-02-01', dateTo: '2026-01-01' })).toBe(
      SERVICE_DATE_RANGE_MESSAGE,
    );
  });

  test('an end date without a start date is rejected', () => {
    expect(checkServiceDates({ dateFrom: null, dateTo: '2026-01-01' })).toBe(
      SERVICE_DATE_RANGE_MESSAGE,
    );
  });
});

describe('computeServiceOdometer (_get_odometer, :55-59)', () => {
  test('a linked odometer copies its value', () => {
    expect(computeServiceOdometer(1500)).toBe(1500);
    expect(computeServiceOdometer(0)).toBe(0);
  });

  test('without a linked odometer the value is 0', () => {
    expect(computeServiceOdometer(null)).toBe(0);
  });
});

describe('planServiceOdometerCreate (_set_odometer, :61-70)', () => {
  const base = { dateFrom: '2026-01-05', vehicleId: 7n, today: '2026-12-11' };

  test('the odometer log takes the value, the service date and the vehicle', () => {
    expect(planServiceOdometerCreate({ ...base, odometer: 1200 })).toEqual({
      ok: true,
      values: { value: 1200, date: '2026-01-05', vehicleId: 7n },
    });
  });

  test('without a service date the log takes today', () => {
    expect(planServiceOdometerCreate({ ...base, dateFrom: null, odometer: 1200 })).toEqual({
      ok: true,
      values: { value: 1200, date: '2026-12-11', vehicleId: 7n },
    });
  });

  test('an emptied odometer raises', () => {
    expect(planServiceOdometerCreate({ ...base, odometer: 0 })).toEqual({
      ok: false,
      message: EMPTY_ODOMETER_MESSAGE,
    });
    expect(planServiceOdometerCreate({ ...base, odometer: null })).toEqual({
      ok: false,
      message: EMPTY_ODOMETER_MESSAGE,
    });
  });

  test('NaN is truthy in Python and is accepted', () => {
    const plan = planServiceOdometerCreate({ ...base, odometer: Number.NaN });
    expect(plan.ok).toBe(true);
  });
});

describe('normalizeServiceOdometerValues (create, :72-80)', () => {
  test('an odometer of 0 is dropped', () => {
    expect(normalizeServiceOdometerValues({ odometer: 0, amount: 5 })).toEqual({ amount: 5 });
  });

  test('a null odometer is dropped', () => {
    expect(normalizeServiceOdometerValues({ odometer: null, amount: 5 })).toEqual({ amount: 5 });
  });

  test('a NaN odometer is falsy in Python and is dropped', () => {
    expect(normalizeServiceOdometerValues({ odometer: Number.NaN, amount: 5 })).toEqual({
      amount: 5,
    });
  });

  test('a False odometer is dropped', () => {
    expect(normalizeServiceOdometerValues({ odometer: false, amount: 5 })).toEqual({ amount: 5 });
  });

  test('an empty-string odometer is dropped', () => {
    expect(normalizeServiceOdometerValues({ odometer: '', amount: 5 })).toEqual({ amount: 5 });
  });

  test('a positive odometer is kept', () => {
    expect(normalizeServiceOdometerValues({ odometer: 42, amount: 5 })).toEqual({
      odometer: 42,
      amount: 5,
    });
  });

  test('the input is not mutated', () => {
    const vals = { odometer: 0, amount: 5 };
    normalizeServiceOdometerValues(vals);
    expect(vals).toEqual({ odometer: 0, amount: 5 });
  });
});
