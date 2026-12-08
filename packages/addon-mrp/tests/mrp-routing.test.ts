import { describe, expect, test } from 'bun:test';

import {
  computeOperationCost,
  computeOperationTotals,
  computeRoutingWorkorderCounts,
  computeTimeCycle,
  getWorkcenterCapacity,
  hasCyclicDependencies,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_routing.py.

describe('computeTimeCycle', () => {
  // _compute_time_cycle, mrp_routing.py:76-106, the time_cycle part.
  test('manual operations keep their manual duration', () => {
    expect(
      computeTimeCycle({
        timeMode: 'manual',
        timeCycleManual: 18,
        historicalWorkorders: [{ duration: 50, qtyProduced: 1, capacity: 1 }],
      }),
    ).toBe(18);
  });

  test('without history a computed operation falls back to manual', () => {
    expect(computeTimeCycle({ timeMode: 'auto', timeCycleManual: 18 })).toBe(18);
  });

  test('the history averages duration over capacity-normalized cycles', () => {
    // test_order.py:2626-2667: the average of the kept operations.
    expect(
      computeTimeCycle({
        timeMode: 'auto',
        timeCycleManual: 60,
        historicalWorkorders: [
          { duration: 15, qtyProduced: 1, capacity: 1 },
          { duration: 10, qtyProduced: 1, capacity: 1 },
        ],
      }),
    ).toBe(12.5);
  });

  test('producing under capacity counts as one cycle', () => {
    // test_order.py:2681-2725: 1 item with capacity 2 in 10mn is 10mn.
    expect(
      computeTimeCycle({
        timeMode: 'auto',
        timeCycleManual: 60,
        historicalWorkorders: [{ duration: 10, qtyProduced: 1, capacity: 2 }],
      }),
    ).toBe(10);
    expect(
      computeTimeCycle({
        timeMode: 'auto',
        timeCycleManual: 60,
        historicalWorkorders: [{ duration: 10, qtyProduced: 2, capacity: 2 }],
      }),
    ).toBe(10);
  });

  test('cycles round up', () => {
    // 5 produced with capacity 2 is 3 cycles, so 30mn is 10mn per cycle.
    expect(
      computeTimeCycle({
        timeMode: 'auto',
        timeCycleManual: 60,
        historicalWorkorders: [{ duration: 30, qtyProduced: 5, capacity: 2 }],
      }),
    ).toBe(10);
  });
});

describe('computeOperationTotals', () => {
  // _compute_time_cycle, mrp_routing.py:107-121, the totals part.
  test('the Odoo operation total of 165 minutes', () => {
    // test_bom.py:60-172 with workcenter_1: capacity 2, setup 10, cleanup 5,
    // efficiency 80, BOM quantity 4 and a 60mn manual cycle.
    const capacity = getWorkcenterCapacity({
      rules: [
        {
          productId: null,
          uom: { id: 1n, factor: 1 },
          capacity: 2,
          timeStart: 10,
          timeStop: 5,
        },
      ],
      productId: 50n,
      productUom: { id: 1n, factor: 1 },
      unit: { id: 1n, factor: 1 },
      digits: 2,
      timeStart: 10,
      timeStop: 5,
      defaultCapacity: 4,
    });
    expect(
      computeOperationTotals({
        timeCycle: 60,
        quantity: 4,
        capacity: capacity.capacity,
        setup: capacity.setup,
        cleanup: capacity.cleanup,
        timeEfficiency: 80,
      }),
    ).toEqual({ cycleNumber: 2, timeTotal: 165, showTimeTotal: true });
  });

  test('one cycle without setup hides the total', () => {
    expect(
      computeOperationTotals({
        timeCycle: 12,
        quantity: 1,
        capacity: 2,
        setup: 0,
        cleanup: 0,
        timeEfficiency: 100,
      }),
    ).toEqual({ cycleNumber: 1, timeTotal: 12, showTimeTotal: false });
  });

  test('a zero efficiency is read as 100', () => {
    expect(
      computeOperationTotals({
        timeCycle: 12,
        quantity: 1,
        capacity: 1,
        setup: 0,
        cleanup: 0,
        timeEfficiency: 0,
      }).timeTotal,
    ).toBe(12);
  });

  test('setup and cleanup are tested at zero digits for the total', () => {
    const base = {
      timeCycle: 12,
      quantity: 1,
      capacity: 2,
      timeEfficiency: 100,
    };
    expect(computeOperationTotals({ ...base, setup: 0.4, cleanup: 0 }).showTimeTotal).toBe(false);
    expect(computeOperationTotals({ ...base, setup: 0.6, cleanup: 0 }).showTimeTotal).toBe(true);
  });

  test('three produced with capacity 2 is two cycles', () => {
    // test_order.py:2726-2760: 1 -> 10mn, 2 -> 10mn, 3 -> 20mn with capacity 2.
    expect(
      computeOperationTotals({
        timeCycle: 10,
        quantity: 3,
        capacity: 2,
        setup: 0,
        cleanup: 0,
        timeEfficiency: 100,
      }).cycleNumber,
    ).toBe(2);
  });
});

describe('computeRoutingWorkorderCounts', () => {
  // _compute_workorder_count, mrp_routing.py:123-129.
  test('done work orders are counted per operation', () => {
    const result = computeRoutingWorkorderCounts([1n, 2n], [{ operationId: 1n, count: 3 }]);
    expect(result.get(1n)).toBe(3);
    expect(result.get(2n)).toBe(0);
  });
});

describe('computeOperationCost', () => {
  // _compute_cost, mrp_routing.py:131-135.
  test('the total duration in hours times the hourly cost', () => {
    expect(computeOperationCost(165, 60)).toBe(165);
    expect(computeOperationCost(30, 12)).toBe(6);
  });
});

describe('hasCyclicDependencies', () => {
  // _check_no_cyclic_dependencies, mrp_routing.py:137-141, through
  // models._has_cycle, odoo/orm/models.py:5125-5181.
  const edges = (entries: [bigint, bigint[]][]) => new Map(entries);

  test('an operation blocked by itself is a cycle', () => {
    expect(hasCyclicDependencies([1n], edges([[1n, [1n]]]))).toBe(true);
  });

  test('two operations blocking each other are a cycle', () => {
    expect(
      hasCyclicDependencies(
        [1n],
        edges([
          [1n, [2n]],
          [2n, [1n]],
        ]),
      ),
    ).toBe(true);
  });

  test('a cycle reachable from the operations is a cycle', () => {
    expect(
      hasCyclicDependencies(
        [1n],
        edges([
          [1n, [2n]],
          [2n, [3n]],
          [3n, [2n]],
        ]),
      ),
    ).toBe(true);
  });

  test('a diamond is not a cycle', () => {
    expect(
      hasCyclicDependencies(
        [1n],
        edges([
          [1n, [2n, 3n]],
          [2n, [4n]],
          [3n, [4n]],
        ]),
      ),
    ).toBe(false);
  });

  test('an unreachable cycle is not a cycle', () => {
    expect(
      hasCyclicDependencies(
        [1n],
        edges([
          [1n, [2n]],
          [3n, [4n]],
          [4n, [3n]],
        ]),
      ),
    ).toBe(false);
  });

  test('no operations is no cycle', () => {
    expect(hasCyclicDependencies([], edges([]))).toBe(false);
  });
});
