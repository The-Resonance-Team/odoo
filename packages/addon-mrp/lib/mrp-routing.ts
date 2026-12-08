// Pure ports of Odoo 20 mrp.routing.workcenter computes and checks.
// Source: odoo-old/addons/mrp/models/mrp_routing.py.
// Historical work orders, resolved capacities and context values are inputs.

import { floatIsZero, floatRound } from '@odoo/addon-uom';

export interface HistoricalWorkorderTime {
  /** mrp.workorder.duration in minutes. */
  readonly duration: number;
  readonly qtyProduced: number;
  /**
   * mrp.workcenter._get_capacity(item.product_id, item.uom_id,
   * operation.bom_id.product_qty or 1) resolved capacity.
   */
  readonly capacity: number;
}

export interface TimeCycleInput {
  readonly timeMode: string;
  readonly timeCycleManual: number;
  /** Done work orders with qty_produced > 0, in Odoo's order and limit. */
  readonly historicalWorkorders?: readonly HistoricalWorkorderTime[];
}

/**
 * _compute_time_cycle (mrp_routing.py:76-106), the time_cycle part: manual
 * operations keep their manual duration; computed ones average the history's
 * total duration over its capacity-normalized cycles, or fall back to manual
 * without history.
 */
export function computeTimeCycle(input: TimeCycleInput): number {
  if (input.timeMode === 'manual') return input.timeCycleManual;
  let totalDuration = 0;
  let cycleNumber = 0;
  for (const item of input.historicalWorkorders ?? []) {
    if (item.capacity === 0) throw new Error('float division by zero: capacity');
    totalDuration += item.duration;
    cycleNumber += floatRound(item.qtyProduced / item.capacity, {
      precisionDigits: 0,
      roundingMethod: 'UP',
    });
  }
  return cycleNumber ? totalDuration / cycleNumber : input.timeCycleManual;
}

export interface OperationTotalsInput {
  readonly timeCycle: number;
  /** Context quantity, else bom.product_qty, else 1. */
  readonly quantity: number;
  /** workcenter._get_capacity capacity. */
  readonly capacity: number;
  readonly setup: number;
  readonly cleanup: number;
  readonly timeEfficiency: number;
}

export interface OperationTotals {
  readonly cycleNumber: number;
  readonly timeTotal: number;
  readonly showTimeTotal: boolean;
}

/**
 * _compute_time_cycle (mrp_routing.py:107-121), the total part:
 * cycle_number = ceil(quantity / capacity), time_total = setup + cleanup +
 * cycle_number * time_cycle * 100 / (time_efficiency or 100), and the total is
 * shown for several cycles or a non-zero setup plus cleanup.
 */
export function computeOperationTotals(input: OperationTotalsInput): OperationTotals {
  if (input.capacity === 0) throw new Error('float division by zero: capacity');
  const cycleNumber = floatRound(input.quantity / input.capacity, {
    precisionDigits: 0,
    roundingMethod: 'UP',
  });
  const timeTotal =
    input.setup +
    input.cleanup +
    (cycleNumber * input.timeCycle * 100) / (input.timeEfficiency || 100);
  return {
    cycleNumber,
    timeTotal,
    showTimeTotal:
      cycleNumber > 1 || !floatIsZero(input.setup + input.cleanup, { precisionDigits: 0 }),
  };
}

export interface RoutingWorkorderCountGroup {
  readonly operationId: bigint;
  /** __count of done work orders. */
  readonly count: number;
}

/** _compute_workorder_count (mrp_routing.py:123-129). */
export function computeRoutingWorkorderCounts(
  operationIds: readonly bigint[],
  groups: readonly RoutingWorkorderCountGroup[],
): Map<bigint, number> {
  const counts = new Map(groups.map((group) => [group.operationId, group.count]));
  return new Map(operationIds.map((id) => [id, counts.get(id) ?? 0]));
}

/** _compute_cost (mrp_routing.py:131-135): (time_total / 60) * costs_hour. */
export function computeOperationCost(timeTotal: number, costsHour: number): number {
  return (timeTotal / 60) * costsHour;
}

/**
 * _check_no_cyclic_dependencies (mrp_routing.py:137-141) through
 * models._has_cycle (odoo/orm/models.py:5125-5181): true when any operation
 * reachable from these operations reaches itself by following blocked_by.
 */
export function hasCyclicDependencies(
  operationIds: readonly bigint[],
  blockedBy: ReadonlyMap<bigint, readonly bigint[]>,
): boolean {
  // The SQL starts from these ids and closes over the relation.
  const reachable = new Set<bigint>();
  const pending = [...operationIds];
  while (pending.length > 0) {
    const id = pending.pop() as bigint;
    if (reachable.has(id)) continue;
    reachable.add(id);
    for (const next of blockedBy.get(id) ?? []) {
      if (!reachable.has(next)) pending.push(next);
    }
  }

  const state = new Map<bigint, 'visiting' | 'done'>();
  const visit = (id: bigint): boolean => {
    state.set(id, 'visiting');
    for (const next of blockedBy.get(id) ?? []) {
      if (!reachable.has(next)) continue;
      const seen = state.get(next);
      if (seen === 'visiting') return true;
      if (seen !== 'done' && visit(next)) return true;
    }
    state.set(id, 'done');
    return false;
  };
  for (const id of reachable) {
    if (!state.has(id) && visit(id)) return true;
  }
  return false;
}
