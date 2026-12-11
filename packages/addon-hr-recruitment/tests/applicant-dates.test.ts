import { describe, expect, test } from 'bun:test';

import { computeDateClosed, computeDay, computeDelay } from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant.py.
// _compute_day: :455-469, _compute_delay: :471-477, _compute_date_closed: :620-626.

describe('computeDay (_compute_day, :455-469)', () => {
  // No Odoo test asserts day_open/day_close; cases derive from the source.
  const createDate = new Date('2024-01-01T00:00:00Z');

  test('open and close days are the spans from creation', () => {
    // :457-460 and :463-466: total_seconds() / (24.0 * 3600).
    expect(
      computeDay({
        createDate,
        dateOpen: new Date('2024-01-02T12:00:00Z'),
        dateClosed: new Date('2024-01-04T00:00:00Z'),
      }),
    ).toEqual({ dayOpen: 1.5, dayClose: 3 });
  });

  test('an unset date yields no day', () => {
    // :461-462 and :467-468: day_open/day_close = False.
    expect(computeDay({ createDate, dateOpen: null, dateClosed: null })).toEqual({
      dayOpen: null,
      dayClose: null,
    });
  });
});

describe('computeDelay (_compute_delay, :471-477)', () => {
  // No Odoo test asserts delay_close; cases derive from the source.
  test('delay is the close day minus the open day', () => {
    // :473-474.
    expect(
      computeDelay({ dateOpen: new Date('2024-01-02T00:00:00Z'), dayOpen: 2, dayClose: 5 }),
    ).toBe(3);
  });

  test('without an assignment date there is no delay', () => {
    // :472-473 requires date_open.
    expect(computeDelay({ dateOpen: null, dayOpen: null, dayClose: 5 })).toBeNull();
  });

  test('a zero close day is falsy in Odoo and yields no delay', () => {
    // :473: the check is on day_close, so a same-day close gives False.
    expect(
      computeDelay({ dateOpen: new Date('2024-01-02T00:00:00Z'), dayOpen: 0, dayClose: 0 }),
    ).toBeNull();
  });
});

describe('computeDateClosed (_compute_date_closed, :620-626)', () => {
  const now = new Date('2024-05-06T07:08:09Z');

  test('entering a hired stage stamps the hire date', () => {
    // :622-623; Odoo test test_recruitment.py:273-300
    // (test_target_on_application_hiring) moves an applicant to a hired stage.
    expect(computeDateClosed({ stageHired: true, dateClosed: null, now })).toEqual(now);
  });

  test('an existing hire date is kept', () => {
    // :622: "and not applicant.date_closed".
    const dateClosed = new Date('2024-04-01T00:00:00Z');
    expect(computeDateClosed({ stageHired: true, dateClosed, now })).toEqual(dateClosed);
  });

  test('leaving the hired stage clears the date', () => {
    // :624-625: if not hired_stage: date_closed = False. The test moves the
    // applicant back to a non-hired stage.
    expect(
      computeDateClosed({
        stageHired: false,
        dateClosed: new Date('2024-04-01T00:00:00Z'),
        now,
      }),
    ).toBeNull();
  });
});
