import { describe, expect, test } from 'bun:test';

import { Intervals } from '../index';

// Odoo 20 source: odoo-old/odoo/tools/intervals.py.
// Cases: odoo-old/odoo/addons/test_base/tests/test_tools/test_intervals.py.
// (addons/resource/tests/test_utils.py in the pinned checkout has no interval
// cases; see docs/diff/resource-intervals.md.)

type Span = readonly [number, number];

function records(pairs: readonly Span[]): [number, number, Set<unknown>][] {
  return pairs.map(([start, stop]) => [start, stop, new Set()]);
}

function spans<R>(intervals: Intervals<number, R>): Span[] {
  return [...intervals].map(([start, stop]) => [start, stop]);
}

describe('Intervals.overlappingWith (test_intervals.py::test_overlapping_with)', () => {
  test('touching intervals do not overlap', () => {
    const left = new Intervals(records([[10, 20]]));
    expect(spans(left.overlappingWith(new Intervals(records([[20, 25]]))))).toEqual([]);
    expect(spans(left.overlappingWith(new Intervals(records([[5, 10]]))))).toEqual([]);
  });
  test('overlapping intervals are returned whole', () => {
    const left = new Intervals(records([[10, 20]]));
    expect(spans(left.overlappingWith(new Intervals(records([[15, 18]]))))).toEqual([[10, 20]]);
  });
  test('several intervals', () => {
    const left = new Intervals(
      records([
        [0, 5],
        [10, 15],
        [20, 25],
        [30, 35],
      ]),
    );
    const right = new Intervals(
      records([
        [6, 7],
        [9, 12],
        [13, 17],
        [22, 23],
        [24, 40],
      ]),
    );
    expect(spans(left.overlappingWith(right))).toEqual([
      [10, 15],
      [20, 25],
      [30, 35],
    ]);
  });
});

describe('Intervals keep_distinct (test_intervals.py::TestKeepDistinctIntervals)', () => {
  const keepDistinct = (pairs: readonly Span[]) =>
    new Intervals(records(pairs), { keepDistinct: true });

  test('adjacent intervals stay apart, overlapping ones merge', () => {
    expect(
      spans(
        keepDistinct([
          [1, 2],
          [2, 4],
        ]),
      ),
    ).toEqual([
      [1, 2],
      [2, 4],
    ]);
    expect(
      spans(
        keepDistinct([
          [1, 3],
          [2, 4],
        ]),
      ),
    ).toEqual([[1, 4]]);
    expect(
      spans(
        keepDistinct([
          [1, 4],
          [2, 3],
        ]),
      ),
    ).toEqual([[1, 4]]);
    expect(
      spans(
        keepDistinct([
          [1, 4],
          [1, 4],
        ]),
      ),
    ).toEqual([[1, 4]]);
    expect(
      spans(
        keepDistinct([
          [2, 4],
          [1, 2],
        ]),
      ),
    ).toEqual([
      [1, 2],
      [2, 4],
    ]);
  });

  test('the flag of the left operand propagates through operations', () => {
    // test_keep_distinct: A & B keeps A's flag, and C - D keeps it again.
    const a = new Intervals(records([[0, 10]]));
    const b = keepDistinct([
      [-5, 5],
      [5, 15],
    ]);
    const c = a.intersection(b);
    expect(c.keepDistinct).toBe(false);
    expect(spans(c)).toEqual([[0, 10]]);
    expect(spans(c.difference(new Intervals()))).toEqual([[0, 10]]);
  });

  test('intersection and difference of keep_distinct operands', () => {
    const left = keepDistinct([[10, 20]]);
    expect(spans(left.intersection(keepDistinct([[15, 18]])))).toEqual([[15, 18]]);
    expect(spans(left.difference(keepDistinct([[15, 18]])))).toEqual([
      [10, 15],
      [18, 20],
    ]);
  });
});

describe('Intervals edge cases', () => {
  test('empty intervals are discarded', () => {
    expect(
      spans(
        new Intervals(
          records([
            [1, 1],
            [2, 1],
            [3, 3],
            [4, 5],
          ]),
        ),
      ),
    ).toEqual([[4, 5]]);
  });

  test('an empty collection is false', () => {
    const empty = new Intervals<number>();
    expect(empty.isEmpty).toBe(true);
    expect(empty.length).toBe(0);
    expect([...empty]).toEqual([]);
  });

  test('float bounds (hours) compare exactly', () => {
    expect(
      spans(
        new Intervals(
          records([
            [8.5, 12.25],
            [12.25, 17.75],
          ]),
        ),
      ),
    ).toEqual([[8.5, 17.75]]);
    expect(
      spans(
        new Intervals(
          records([
            [8.5, 12.25],
            [12.25, 17.75],
          ]),
          { keepDistinct: true },
        ),
      ),
    ).toEqual([
      [8.5, 12.25],
      [12.25, 17.75],
    ]);
    expect(
      spans(
        new Intervals(
          records([
            [0, 0.5],
            [0.25, 1.75],
          ]),
        ),
      ),
    ).toEqual([[0, 1.75]]);
  });

  test('Date bounds use the natural comparator', () => {
    const start = new Date('2026-01-05T08:00:00Z');
    const middle = new Date('2026-01-05T12:00:00Z');
    const stop = new Date('2026-01-05T17:00:00Z');
    const intervals = new Intervals<Date>([
      [middle, stop, new Set()],
      [start, middle, new Set()],
    ]);
    expect(
      [...intervals].map(([left, right]) => [left.toISOString(), right.toISOString()]),
    ).toEqual([['2026-01-05T08:00:00.000Z', '2026-01-05T17:00:00.000Z']]);
  });

  test('mergeRecords unites the payload of merged intervals', () => {
    const merge = <T>(left: Set<T>, right: Set<T>): Set<T> => new Set([...left, ...right]);
    const left = new Intervals<number, Set<string>>([[0, 2, new Set(['a'])]], {
      mergeRecords: merge,
    });
    const right = new Intervals<number, Set<string>>([[1, 3, new Set(['b'])]], {
      mergeRecords: merge,
    });
    expect([...left.union(right)]).toEqual([[0, 3, new Set(['a', 'b'])]]);
  });

  test('intersection and difference keep the left records', () => {
    const left = new Intervals<number, Set<string>>([[0, 2, new Set(['a'])]]);
    const right = new Intervals<number, Set<string>>([[1, 3, new Set(['b'])]]);
    expect([...left.intersection(right)]).toEqual([[1, 2, new Set(['a'])]]);
    expect([...left.difference(right)]).toEqual([[0, 1, new Set(['a'])]]);
  });
});
