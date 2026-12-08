import { describe, expect, test } from 'bun:test';

import {
  computeBlockedTime,
  computeOee,
  computePerformance,
  computeProductiveTime,
  computeWorkorderCounts,
  computeWorkingStates,
  isOwnAlternativeWorkcenter,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_workcenter.py.

describe('computeWorkorderCounts', () => {
  // _compute_workorder_count, mrp_workcenter.py:174-198.
  const groups = [
    { workcenterId: 1n, state: 'ready', durationExpected: 30, count: 2 },
    { workcenterId: 1n, state: 'blocked', durationExpected: 10, count: 1 },
    { workcenterId: 1n, state: 'done', durationExpected: 100, count: 5 },
    { workcenterId: 1n, state: 'cancel', durationExpected: 0, count: 1 },
    { workcenterId: 2n, state: 'progress', durationExpected: 20, count: 3 },
  ];

  test('counts every state except done and cancel, and loads three states', () => {
    const result = computeWorkorderCounts([1n, 2n], groups, [{ workcenterId: 1n, count: 1 }]);
    expect(result.get(1n)).toEqual({
      workorderCount: 3,
      workorderBlockedCount: 1,
      workcenterLoad: 40,
      workorderReadyCount: 2,
      workorderProgressCount: 0,
      workorderLateCount: 1,
    });
    expect(result.get(2n)).toEqual({
      workorderCount: 3,
      workorderBlockedCount: 0,
      workcenterLoad: 20,
      workorderReadyCount: 0,
      workorderProgressCount: 3,
      workorderLateCount: 0,
    });
  });

  test('a workcenter without work orders has zeroes', () => {
    expect(computeWorkorderCounts([3n], [], []).get(3n)).toEqual({
      workorderCount: 0,
      workorderBlockedCount: 0,
      workcenterLoad: 0,
      workorderReadyCount: 0,
      workorderProgressCount: 0,
      workorderLateCount: 0,
    });
  });
});

describe('isOwnAlternativeWorkcenter', () => {
  // _check_alternative_workcenter, mrp_workcenter.py:96-100.
  test('a workcenter cannot be its own alternative', () => {
    expect(isOwnAlternativeWorkcenter(1n, [2n, 1n])).toBe(true);
    expect(isOwnAlternativeWorkcenter(3n, [2n, 1n])).toBe(false);
    expect(isOwnAlternativeWorkcenter(1n, [])).toBe(false);
  });
});

describe('computeWorkingStates', () => {
  // _compute_working_state, mrp_workcenter.py:200-224.
  test('no open log is normal', () => {
    expect(computeWorkingStates([1n], []).get(1n)).toBe('normal');
  });

  test('productive or performance is done, anything else is blocked', () => {
    const result = computeWorkingStates(
      [1n, 2n, 3n],
      [
        { workcenterId: 1n, lossType: 'productive' },
        { workcenterId: 2n, lossType: 'performance' },
        { workcenterId: 3n, lossType: 'availability' },
      ],
    );
    expect(result.get(1n)).toBe('done');
    expect(result.get(2n)).toBe('done');
    expect(result.get(3n)).toBe('blocked');
  });

  test('the first log in search order decides', () => {
    // mrp.workcenter.productivity is ordered id desc.
    const result = computeWorkingStates(
      [1n],
      [
        { workcenterId: 1n, lossType: 'availability' },
        { workcenterId: 1n, lossType: 'productive' },
      ],
    );
    expect(result.get(1n)).toBe('blocked');
  });
});

describe('computeBlockedTime and computeProductiveTime', () => {
  // _compute_blocked_time, mrp_workcenter.py:226-236;
  // _compute_productive_time, mrp_workcenter.py:238-248.
  const logs = [
    { workcenterId: 1n, lossType: 'productive', duration: 30 },
    { workcenterId: 1n, lossType: 'availability', duration: 90 },
    { workcenterId: 2n, lossType: 'quality', duration: 60 },
  ];

  test('blocked time sums every non-productive log in hours', () => {
    const result = computeBlockedTime([1n, 2n, 3n], logs);
    // test_oee.py:47-96: 5.85 blocked minutes.
    expect(result.get(1n)).toBe(1.5);
    expect(result.get(2n)).toBe(1);
    expect(result.get(3n)).toBe(0);
  });

  test('productive time sums only productive logs in hours', () => {
    const result = computeProductiveTime([1n, 2n], logs);
    expect(result.get(1n)).toBe(0.5);
    expect(result.get(2n)).toBe(0);
  });
});

describe('computeOee', () => {
  // _compute_oee, mrp_workcenter.py:250-273.
  test('productive share of the logged time, rounded to two digits', () => {
    // test_oee.py:47-96: 13 productive and 5.85 blocked minutes.
    const result = computeOee(
      [1n],
      [
        { workcenterId: 1n, lossType: 'productive', duration: 13 },
        { workcenterId: 1n, lossType: 'availability', duration: 5.85 },
      ],
    );
    expect(result.get(1n)).toBe(68.97);
  });

  test('without productive time the OEE is zero', () => {
    expect(
      computeOee([1n], [{ workcenterId: 1n, lossType: 'quality', duration: 10 }]).get(1n),
    ).toBe(0);
  });

  test('without any log the OEE is zero', () => {
    expect(computeOee([1n], []).get(1n)).toBe(0);
  });
});

describe('computePerformance', () => {
  // _compute_performance, mrp_workcenter.py:275-286.
  test('expected over real duration in percent', () => {
    expect(
      computePerformance([1n], [{ workcenterId: 1n, durationExpected: 50, duration: 100 }]).get(1n),
    ).toBe(50);
  });

  test('a missing or zero real duration gives zero', () => {
    const result = computePerformance(
      [1n, 2n],
      [{ workcenterId: 1n, durationExpected: 50, duration: 0 }],
    );
    expect(result.get(1n)).toBe(0);
    expect(result.get(2n)).toBe(0);
  });
});
