// Odoo 20 source: odoo-old/addons/mrp/models/mrp_production.py
// _compute_date_deadline :497-501, _compute_date_finished :819-828,
// _calculate_expected_finished_date :830-849,
// _should_postpone_date_finished :1559-1561.
// Odoo cases: test_order.py:124-127 (finished move one hour after date_start),
// test_order.py:220-230 (produce_delay 5 days),
// test_order.py:5059-5132 (workcenter calendar).
import { describe, expect, test } from 'bun:test';

import { calculateExpectedFinishedDate, computeDateDeadline, computeDateFinished } from '../index';

const at = (iso: string) => new Date(iso);

describe('computeDateDeadline (mrp_production.py:497-501)', () => {
  test('the earliest finished move deadline wins', () => {
    expect(
      computeDateDeadline({
        dateDeadline: at('2026-01-05T00:00:00Z'),
        finishedMoveDeadlines: [
          at('2026-01-03T10:00:00Z'),
          at('2026-01-02T08:00:00Z'),
          at('2026-01-04T00:00:00Z'),
        ],
      }),
    ).toEqual(at('2026-01-02T08:00:00Z'));
  });

  test('moves without a deadline are ignored', () => {
    expect(
      computeDateDeadline({
        dateDeadline: null,
        finishedMoveDeadlines: [null, at('2026-01-03T10:00:00Z'), null],
      }),
    ).toEqual(at('2026-01-03T10:00:00Z'));
  });

  test('without any finished deadline the current deadline is kept', () => {
    const current = at('2026-01-05T00:00:00Z');
    expect(computeDateDeadline({ dateDeadline: current, finishedMoveDeadlines: [null] })).toBe(
      current,
    );
    expect(computeDateDeadline({ dateDeadline: null, finishedMoveDeadlines: [] })).toBeNull();
  });
});

describe('computeDateFinished (mrp_production.py:819-828)', () => {
  const start = at('2024-01-01T08:00:00Z');

  test('the BoM produce delay is added in days', () => {
    // test_order.py:225-230: produce_delay 5.
    expect(
      computeDateFinished({
        dateStart: start,
        isPlanned: false,
        state: 'confirmed',
        produceDelayDays: 5,
        workorders: [],
        dateFinished: null,
      }),
    ).toEqual(at('2024-01-06T08:00:00Z'));
  });

  test('without a produce delay and workorders the default hour is added', () => {
    // test_order.py:124-127: production_move.date is date_start + 1 hour.
    expect(
      computeDateFinished({
        dateStart: start,
        isPlanned: false,
        state: 'confirmed',
        produceDelayDays: 0,
        workorders: [],
        dateFinished: null,
      }),
    ).toEqual(at('2024-01-01T09:00:00Z'));
  });

  test('without a produce delay the workorder durations are added', () => {
    expect(
      computeDateFinished({
        dateStart: start,
        isPlanned: false,
        state: 'confirmed',
        produceDelayDays: 0,
        workorders: [
          { workcenterId: 1n, durationExpected: 30 },
          { workcenterId: 2n, durationExpected: 60 },
        ],
        dateFinished: null,
      }),
    ).toEqual(at('2024-01-01T09:30:00Z'));
  });

  test('a non-zero produce delay does not consult workorder availability', () => {
    let called = false;
    expect(
      computeDateFinished({
        dateStart: start,
        isPlanned: false,
        state: 'confirmed',
        produceDelayDays: 2,
        workorders: [{ workcenterId: 1n, durationExpected: 30 }],
        getFirstAvailableSlot: () => {
          called = true;
          return { from: start, to: at('2024-01-03T20:00:00Z') };
        },
        dateFinished: null,
      }),
    ).toEqual(at('2024-01-03T08:00:00Z'));
    expect(called).toBe(false);
  });

  test('the workcenter plan replaces the duration fallback when it resolves', () => {
    expect(
      computeDateFinished({
        dateStart: start,
        isPlanned: false,
        state: 'confirmed',
        produceDelayDays: 0,
        workorders: [{ workcenterId: 1n, durationExpected: 60 }],
        getFirstAvailableSlot: (workcenterId, from) => {
          expect(workcenterId).toBe(1n);
          expect(from).toEqual(start);
          return { from, to: at('2024-01-01T09:30:00Z') };
        },
        dateFinished: null,
      }),
    ).toEqual(at('2024-01-01T09:30:00Z'));
  });

  test('an unresolved workcenter slot falls back to the durations', () => {
    expect(
      computeDateFinished({
        dateStart: start,
        isPlanned: false,
        state: 'confirmed',
        produceDelayDays: 0,
        workorders: [{ workcenterId: 1n, durationExpected: 45 }],
        getFirstAvailableSlot: () => null,
        dateFinished: null,
      }),
    ).toEqual(at('2024-01-01T08:45:00Z'));
  });

  test('a planned, finished or dateless production keeps its current date', () => {
    const current = at('2024-02-01T00:00:00Z');
    const base = {
      dateStart: start,
      state: 'confirmed',
      produceDelayDays: 3,
      workorders: [],
      dateFinished: current,
    };
    expect(computeDateFinished({ ...base, isPlanned: true })).toBe(current);
    expect(computeDateFinished({ ...base, isPlanned: false, state: 'done' })).toBe(current);
    expect(computeDateFinished({ ...base, isPlanned: false, dateStart: null })).toBe(current);
  });
});

describe('calculateExpectedFinishedDate (mrp_production.py:830-849)', () => {
  const start = at('2024-01-01T08:00:00Z');

  test('without workorders there is no expected date', () => {
    expect(calculateExpectedFinishedDate(start, [])).toBeNull();
  });

  test('without a slot resolver there is no expected date', () => {
    expect(
      calculateExpectedFinishedDate(start, [{ workcenterId: 1n, durationExpected: 60 }]),
    ).toBeNull();
  });

  test('workorders on one workcenter run in sequence', () => {
    // test_order.py:5059-5132: the second operation starts when the first ends.
    const slots: Array<[bigint, Date]> = [];
    const result = calculateExpectedFinishedDate(
      start,
      [
        { workcenterId: 1n, durationExpected: 60 },
        { workcenterId: 1n, durationExpected: 30 },
      ],
      (workcenterId, from, duration) => {
        slots.push([workcenterId, from]);
        return { from, to: new Date(from.getTime() + duration * 60_000) };
      },
    );
    expect(result).toEqual(at('2024-01-01T09:30:00Z'));
    expect(slots).toEqual([
      [1n, start],
      [1n, at('2024-01-01T09:00:00Z')],
    ]);
  });

  test('different workcenters run in parallel and the latest finish wins', () => {
    const result = calculateExpectedFinishedDate(
      start,
      [
        { workcenterId: 1n, durationExpected: 30 },
        { workcenterId: 2n, durationExpected: 120 },
      ],
      (_workcenterId, from, duration) => ({
        from,
        to: new Date(from.getTime() + duration * 60_000),
      }),
    );
    expect(result).toEqual(at('2024-01-01T10:00:00Z'));
  });

  test('an unavailable workcenter makes the whole plan unresolved', () => {
    expect(
      calculateExpectedFinishedDate(
        start,
        [
          { workcenterId: 1n, durationExpected: 30 },
          { workcenterId: 2n, durationExpected: 30 },
        ],
        (workcenterId, from, duration) =>
          workcenterId === 2n ? null : { from, to: new Date(from.getTime() + duration * 60_000) },
      ),
    ).toBeNull();
  });
});
