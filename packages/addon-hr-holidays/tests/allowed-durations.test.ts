import { describe, expect, test } from 'bun:test';

import { computeAllowedRequestDurations } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _compute_allowed_request_durations :361-364, _get_allowed_request_durations :366-381.

describe('computeAllowedRequestDurations (_get_allowed_request_durations, :366-381)', () => {
  test('a type requested by day can only use a full duration', () => {
    expect(computeAllowedRequestDurations({ lastSeveralDays: false, requestUnit: 'day' })).toEqual([
      'full',
    ]);
  });

  test('a half-day type offers am and pm', () => {
    expect(
      computeAllowedRequestDurations({ lastSeveralDays: false, requestUnit: 'half_day' }),
    ).toEqual(['full', 'am', 'pm']);
  });

  test('a type requested in hours also offers a specific duration', () => {
    expect(computeAllowedRequestDurations({ lastSeveralDays: false, requestUnit: 'hour' })).toEqual(
      ['full', 'am', 'pm', 'specific'],
    );
  });

  test('a request over several days is always full, even in hours', () => {
    // :375: last_several_days short-circuits before the request unit.
    expect(computeAllowedRequestDurations({ lastSeveralDays: true, requestUnit: 'hour' })).toEqual([
      'full',
    ]);
    expect(
      computeAllowedRequestDurations({ lastSeveralDays: true, requestUnit: 'half_day' }),
    ).toEqual(['full']);
  });
});
