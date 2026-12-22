import { describe, expect, test } from 'bun:test';

import { isFullDayRequest, type FullDayRequestInput } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py:32-44
//   _l10n_in_is_full_day_request
// No Odoo test covers the method directly; the cases below are the source
// branches and the values used by test_sandwich_leave.py.

function input(overrides: Partial<FullDayRequestInput> = {}): FullDayRequestInput {
  return {
    requestUnit: 'day',
    requestDateFromPeriod: null,
    requestDateToPeriod: null,
    numberOfHours: 8,
    defaultHours: 8,
    ...overrides,
  };
}

describe('isFullDayRequest (_l10n_in_is_full_day_request, hr_leave.py:32-44)', () => {
  test('an hour request reaching the schedule hours is full (:36-37)', () => {
    expect(isFullDayRequest(input({ requestUnit: 'hour', numberOfHours: 8 }))).toBe(true);
    expect(isFullDayRequest(input({ requestUnit: 'hour', numberOfHours: 4 }))).toBe(false);
  });

  test('an hour request needs a non-zero schedule total (:37)', () => {
    expect(
      isFullDayRequest(input({ requestUnit: 'hour', numberOfHours: 0, defaultHours: 0 })),
    ).toBe(false);
  });

  test('the hours argument overrides number_of_hours (:35)', () => {
    expect(isFullDayRequest(input({ requestUnit: 'hour', numberOfHours: 8, hours: 2 }))).toBe(
      false,
    );
    expect(isFullDayRequest(input({ requestUnit: 'hour', numberOfHours: 2, hours: 8 }))).toBe(true);
  });

  test('a half day from morning to afternoon spans the day (:38-42)', () => {
    expect(
      isFullDayRequest(
        input({
          requestUnit: 'half_day',
          requestDateFromPeriod: 'am',
          requestDateToPeriod: 'pm',
          numberOfHours: 4,
          defaultHours: 16,
        }),
      ),
    ).toBe(true);
  });

  test('a half day from afternoon to morning compares its hours instead (:39-43)', () => {
    // test_sandwich_for_half_day_spanning_weekend_without_fullday: pm Friday to
    // am Monday is 4h of a 16h schedule, so not a full-day request.
    expect(
      isFullDayRequest(
        input({
          requestUnit: 'half_day',
          requestDateFromPeriod: 'pm',
          requestDateToPeriod: 'am',
          numberOfHours: 4,
          defaultHours: 16,
        }),
      ),
    ).toBe(false);
  });

  test('equal periods compare the hours', () => {
    expect(
      isFullDayRequest(
        input({
          requestUnit: 'half_day',
          requestDateFromPeriod: 'am',
          requestDateToPeriod: 'am',
          numberOfHours: 4,
          defaultHours: 8,
        }),
      ),
    ).toBe(false);
  });

  test('without schedule hours a day request is full (:41)', () => {
    expect(isFullDayRequest(input({ numberOfHours: 0, defaultHours: 0 }))).toBe(true);
  });

  test('the comparison uses two decimals (:37, :43)', () => {
    expect(isFullDayRequest(input({ numberOfHours: 7.999 }))).toBe(true);
    expect(isFullDayRequest(input({ numberOfHours: 7.99 }))).toBe(false);
  });
});
