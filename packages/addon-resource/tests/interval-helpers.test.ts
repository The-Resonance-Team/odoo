import { describe, expect, test } from 'bun:test';

import { intervalsOverlap, invertIntervals } from '../index';

// Odoo 20 source: odoo-old/odoo/tools/intervals.py:173-210.
// Cases: odoo-old/odoo/addons/test_base/tests/test_tools/test_intervals.py
// (TestUtils.test_intervals_intersections and test_intervals_inversion).

describe('intervalsOverlap (Odoo TestUtils.test_intervals_intersections)', () => {
  // test_intervals.py:123-137.
  const day = (dayOfMonth: number) => new Date(Date.UTC(2023, 1, dayOfMonth));
  const cases: readonly (readonly [readonly [Date, Date], readonly [Date, Date], boolean])[] = [
    [[day(14), day(15)], [day(15), day(16)], false],
    [[day(14), day(15)], [day(13), day(16)], true],
    [[day(13), day(16)], [day(14), day(15)], true],
    [[day(13), day(16)], [day(15), day(17)], true],
  ];

  test('all Odoo cases', () => {
    for (const [left, right, expected] of cases) {
      expect(intervalsOverlap(left, right)).toBe(expected);
    }
  });

  test('the formula assumes non-zero intervals', () => {
    expect(intervalsOverlap([1, 2], [2, 3])).toBe(false);
    // Odoo's docstring says non-zero intervals; the implementation has no
    // zero-length guard, so a zero-length interval inside another overlaps.
    expect(intervalsOverlap([1, 3], [2, 2])).toBe(true);
    expect(intervalsOverlap([2, 2], [2, 2])).toBe(false);
  });
});

describe('invertIntervals (Odoo TestUtils.test_intervals_inversion)', () => {
  // test_intervals.py:139-201, on February and March 2023.
  const day = (month: number, dayOfMonth: number) =>
    new Date(Date.UTC(2023, month - 1, dayOfMonth));
  const testIntervals: readonly (readonly [Date, Date])[] = [
    [day(2, 5), day(2, 6)], // no adjacent
    [day(2, 7), day(2, 7)], // 0-length
    [day(2, 9), day(2, 10)], // multi-adjacent
    [day(2, 10), day(2, 11)],
    [day(2, 11), day(2, 12)],
    [day(2, 13), day(2, 15)], // overlapping
    [day(2, 14), day(2, 18)],
    [day(2, 15), day(2, 16)], // contained inside the previous
    [day(2, 25), day(3, 10)], // unordered non-adjacent
    [day(2, 20), day(2, 22)],
  ];
  const cases: readonly (readonly [readonly [Date, Date], readonly (readonly [Date, Date])[]])[] = [
    [
      [day(1, 1), day(4, 1)], // all-encompassing
      [
        [day(1, 1), day(2, 5)],
        [day(2, 6), day(2, 9)],
        [day(2, 12), day(2, 13)],
        [day(2, 18), day(2, 20)],
        [day(2, 22), day(2, 25)],
        [day(3, 10), day(4, 1)],
      ],
    ],
    [
      [day(2, 5), day(3, 10)], // exact fit original intervals
      [
        [day(2, 6), day(2, 9)],
        [day(2, 12), day(2, 13)],
        [day(2, 18), day(2, 20)],
        [day(2, 22), day(2, 25)],
      ],
    ],
    [[day(2, 9), day(2, 12)], []], // exact fit of one interval
    [[day(2, 6), day(2, 9)], [[day(2, 6), day(2, 9)]]], // exact fit of one inverted interval
    [[day(2, 8), day(2, 11)], [[day(2, 8), day(2, 9)]]], // overlapping some
    [[day(2, 20), day(2, 24)], [[day(2, 22), day(2, 24)]]], // gap at the end
    [[day(2, 14), day(2, 16)], []], // contained in an interval
    [[day(2, 22), day(2, 25)], [[day(2, 22), day(2, 25)]]], // fit no interval
    [[day(2, 1), day(2, 5)], [[day(2, 1), day(2, 5)]]], // all intervals after the end
  ];

  test('all Odoo cases', () => {
    for (const [limits, expected] of cases) {
      expect(invertIntervals(testIntervals, limits[0], limits[1])).toEqual(
        expected.map(([start, stop]) => [start, stop]),
      );
    }
  });

  test('contiguous gaps are united (Odoo merges through Intervals)', () => {
    expect(
      invertIntervals(
        [
          [2, 3],
          [4, 5],
        ],
        0,
        10,
      ),
    ).toEqual([
      [0, 2],
      [3, 4],
      [5, 10],
    ]);
  });
});
