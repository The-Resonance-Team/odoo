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

describe('Intervals normalization (test_intervals.py::TestIntervals.test_union)', () => {
  const cases: readonly [Span[], Span[]][] = [
    [
      [
        [1, 2],
        [3, 4],
      ],
      [
        [1, 2],
        [3, 4],
      ],
    ],
    [
      [
        [1, 2],
        [2, 4],
      ],
      [[1, 4]],
    ],
    [
      [
        [1, 3],
        [2, 4],
      ],
      [[1, 4]],
    ],
    [
      [
        [1, 4],
        [2, 3],
      ],
      [[1, 4]],
    ],
    [
      [
        [3, 4],
        [1, 2],
      ],
      [
        [1, 2],
        [3, 4],
      ],
    ],
    [
      [
        [2, 4],
        [1, 2],
      ],
      [[1, 4]],
    ],
    [
      [
        [2, 4],
        [1, 3],
      ],
      [[1, 4]],
    ],
    [
      [
        [2, 3],
        [1, 4],
      ],
      [[1, 4]],
    ],
  ];
  for (const [input, expected] of cases) {
    test(`${JSON.stringify(input)} -> ${JSON.stringify(expected)}`, () => {
      expect(spans(new Intervals(records(input)))).toEqual(expected);
    });
  }
});

describe('Intervals intersection (test_intervals.py::test_intersection)', () => {
  const cases: readonly [Span[], Span[], Span[]][] = [
    [[[10, 20]], [[5, 8]], []],
    [[[10, 20]], [[5, 10]], []],
    [[[10, 20]], [[5, 15]], [[10, 15]]],
    [[[10, 20]], [[5, 20]], [[10, 20]]],
    [[[10, 20]], [[5, 25]], [[10, 20]]],
    [[[10, 20]], [[10, 15]], [[10, 15]]],
    [[[10, 20]], [[10, 20]], [[10, 20]]],
    [[[10, 20]], [[10, 25]], [[10, 20]]],
    [[[10, 20]], [[15, 18]], [[15, 18]]],
    [[[10, 20]], [[15, 20]], [[15, 20]]],
    [[[10, 20]], [[15, 25]], [[15, 20]]],
    [[[10, 20]], [[20, 25]], []],
    [
      [
        [0, 5],
        [10, 15],
        [20, 25],
        [30, 35],
      ],
      [
        [6, 7],
        [9, 12],
        [13, 17],
        [22, 23],
        [24, 40],
      ],
      [
        [10, 12],
        [13, 15],
        [22, 23],
        [24, 25],
        [30, 35],
      ],
    ],
  ];
  for (const [left, right, expected] of cases) {
    test(`${JSON.stringify(left)} & ${JSON.stringify(right)}`, () => {
      expect(
        spans(new Intervals(records(left)).intersection(new Intervals(records(right)))),
      ).toEqual(expected);
    });
  }
});

describe('Intervals difference (test_intervals.py::test_difference)', () => {
  const cases: readonly [Span[], Span[], Span[]][] = [
    [[[10, 20]], [[5, 8]], [[10, 20]]],
    [[[10, 20]], [[5, 10]], [[10, 20]]],
    [[[10, 20]], [[5, 15]], [[15, 20]]],
    [[[10, 20]], [[5, 20]], []],
    [[[10, 20]], [[5, 25]], []],
    [[[10, 20]], [[10, 15]], [[15, 20]]],
    [[[10, 20]], [[10, 20]], []],
    [[[10, 20]], [[10, 25]], []],
    [
      [[10, 20]],
      [[15, 18]],
      [
        [10, 15],
        [18, 20],
      ],
    ],
    [[[10, 20]], [[15, 20]], [[10, 15]]],
    [[[10, 20]], [[15, 25]], [[10, 15]]],
    [[[10, 20]], [[20, 25]], [[10, 20]]],
    [
      [
        [0, 5],
        [10, 15],
        [20, 25],
        [30, 35],
      ],
      [
        [6, 7],
        [9, 12],
        [13, 17],
        [22, 23],
        [24, 40],
      ],
      [
        [0, 5],
        [12, 13],
        [20, 22],
        [23, 24],
      ],
    ],
  ];
  for (const [left, right, expected] of cases) {
    test(`${JSON.stringify(left)} - ${JSON.stringify(right)}`, () => {
      expect(spans(new Intervals(records(left)).difference(new Intervals(records(right))))).toEqual(
        expected,
      );
    });
  }
});
