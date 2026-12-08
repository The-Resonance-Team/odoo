// Pure ports of Odoo 20 mrp.workcenter aggregate computes.
// Source: odoo-old/addons/mrp/models/mrp_workcenter.py.
// The _read_group calls are the caller's: their grouped rows arrive as inputs.

import { floatRound } from '@odoo/addon-uom';

export interface WorkorderStateGroup {
  readonly workcenterId: bigint;
  readonly state: string;
  /** duration_expected:sum for this workcenter and state. */
  readonly durationExpected: number;
  /** __count for this workcenter and state. */
  readonly count: number;
}

export interface WorkorderLateCount {
  readonly workcenterId: bigint;
  readonly count: number;
}

export interface WorkcenterWorkorderCounts {
  readonly workorderCount: number;
  readonly workorderBlockedCount: number;
  readonly workcenterLoad: number;
  readonly workorderReadyCount: number;
  readonly workorderProgressCount: number;
  readonly workorderLateCount: number;
}

/**
 * _compute_workorder_count (mrp_workcenter.py:174-198): counts every state
 * except done and cancel, loads blocked, ready and progress durations, and
 * keeps the late count from its own date-filtered group.
 */
export function computeWorkorderCounts(
  workcenterIds: readonly bigint[],
  stateGroups: readonly WorkorderStateGroup[],
  lateCounts: readonly WorkorderLateCount[],
): Map<bigint, WorkcenterWorkorderCounts> {
  const statesByWorkcenter = new Map<bigint, Map<string, number>>(
    workcenterIds.map((id) => [id, new Map()]),
  );
  const loadByWorkcenter = new Map<bigint, number>(workcenterIds.map((id) => [id, 0]));
  for (const group of stateGroups) {
    const states = statesByWorkcenter.get(group.workcenterId);
    if (states === undefined) continue;
    states.set(group.state, group.count);
    if (['blocked', 'ready', 'progress'].includes(group.state)) {
      loadByWorkcenter.set(
        group.workcenterId,
        (loadByWorkcenter.get(group.workcenterId) ?? 0) + group.durationExpected,
      );
    }
  }
  const lateByWorkcenter = new Map(lateCounts.map((late) => [late.workcenterId, late.count]));

  const result = new Map<bigint, WorkcenterWorkorderCounts>();
  for (const workcenterId of workcenterIds) {
    const states = statesByWorkcenter.get(workcenterId) ?? new Map<string, number>();
    let workorderCount = 0;
    for (const [state, count] of states) {
      if (state !== 'done' && state !== 'cancel') workorderCount += count;
    }
    result.set(workcenterId, {
      workorderCount,
      workorderBlockedCount: states.get('blocked') ?? 0,
      workcenterLoad: loadByWorkcenter.get(workcenterId) ?? 0,
      workorderReadyCount: states.get('ready') ?? 0,
      workorderProgressCount: states.get('progress') ?? 0,
      workorderLateCount: lateByWorkcenter.get(workcenterId) ?? 0,
    });
  }
  return result;
}

export type WorkcenterWorkingState = 'normal' | 'blocked' | 'done';

export interface OpenProductivityLog {
  readonly workcenterId: bigint;
  readonly lossType: string;
}

/**
 * _compute_working_state (mrp_workcenter.py:200-224): the first open
 * productivity log (search order, mrp.workcenter.productivity is id desc)
 * decides. No log is normal, productive or performance is done, anything else
 * is blocked.
 */
export function computeWorkingStates(
  workcenterIds: readonly bigint[],
  openTimeLogs: readonly OpenProductivityLog[],
): Map<bigint, WorkcenterWorkingState> {
  const firstLogByWorkcenter = new Map<bigint, OpenProductivityLog>();
  for (const log of openTimeLogs) {
    if (!firstLogByWorkcenter.has(log.workcenterId)) {
      firstLogByWorkcenter.set(log.workcenterId, log);
    }
  }
  const result = new Map<bigint, WorkcenterWorkingState>();
  for (const workcenterId of workcenterIds) {
    const log = firstLogByWorkcenter.get(workcenterId);
    if (log === undefined) {
      result.set(workcenterId, 'normal');
    } else if (log.lossType === 'productive' || log.lossType === 'performance') {
      result.set(workcenterId, 'done');
    } else {
      result.set(workcenterId, 'blocked');
    }
  }
  return result;
}

export interface ProductivityLogDuration {
  readonly workcenterId: bigint;
  readonly lossType: string;
  /** duration in minutes. */
  readonly duration: number;
}

function sumHours(
  workcenterIds: readonly bigint[],
  logs: readonly ProductivityLogDuration[],
  keep: (lossType: string) => boolean,
): Map<bigint, number> {
  const minutes = new Map<bigint, number>(workcenterIds.map((id) => [id, 0]));
  for (const log of logs) {
    if (!keep(log.lossType)) continue;
    if (!minutes.has(log.workcenterId)) continue;
    minutes.set(log.workcenterId, (minutes.get(log.workcenterId) ?? 0) + log.duration);
  }
  return new Map([...minutes].map(([id, total]) => [id, total / 60]));
}

/**
 * _compute_blocked_time (mrp_workcenter.py:226-236): every finished log of the
 * last month whose loss type is not productive, in hours.
 */
export function computeBlockedTime(
  workcenterIds: readonly bigint[],
  logs: readonly ProductivityLogDuration[],
): Map<bigint, number> {
  return sumHours(workcenterIds, logs, (lossType) => lossType !== 'productive');
}

/**
 * _compute_productive_time (mrp_workcenter.py:238-248): every finished log of
 * the last month whose loss type is productive, in hours.
 */
export function computeProductiveTime(
  workcenterIds: readonly bigint[],
  logs: readonly ProductivityLogDuration[],
): Map<bigint, number> {
  return sumHours(workcenterIds, logs, (lossType) => lossType === 'productive');
}

export interface OeeTimeGroup {
  readonly workcenterId: bigint;
  readonly lossType: string;
  /** duration:sum in minutes. */
  readonly duration: number;
}

/**
 * _compute_oee (mrp_workcenter.py:250-273): productive share of all logged
 * time, rounded to two digits; a workcenter without productive time is 0.
 */
export function computeOee(
  workcenterIds: readonly bigint[],
  timeGroups: readonly OeeTimeGroup[],
): Map<bigint, number> {
  const times = new Map<bigint, { productive: number; blocked: number }>(
    workcenterIds.map((id) => [id, { productive: 0, blocked: 0 }]),
  );
  for (const group of timeGroups) {
    const entry = times.get(group.workcenterId);
    if (entry === undefined) continue;
    if (group.lossType === 'productive') entry.productive += group.duration;
    else entry.blocked += group.duration;
  }
  const result = new Map<bigint, number>();
  for (const [workcenterId, entry] of times) {
    result.set(
      workcenterId,
      entry.productive
        ? floatRound((entry.productive * 100) / (entry.productive + entry.blocked), {
            precisionDigits: 2,
          })
        : 0,
    );
  }
  return result;
}

export interface PerformanceGroup {
  readonly workcenterId: bigint;
  /** duration_expected:sum of done work orders. */
  readonly durationExpected: number;
  /** duration:sum of done work orders. */
  readonly duration: number;
}

/**
 * _compute_performance (mrp_workcenter.py:275-286): expected time over real
 * time, in percent. The field stores an Integer, so the ORM truncates the
 * returned float; that storage step is not part of this function.
 */
export function computePerformance(
  workcenterIds: readonly bigint[],
  groups: readonly PerformanceGroup[],
): Map<bigint, number> {
  const expected = new Map<bigint, number>();
  const duration = new Map<bigint, number>();
  for (const group of groups) {
    expected.set(group.workcenterId, group.durationExpected);
    duration.set(group.workcenterId, group.duration);
  }
  const result = new Map<bigint, number>();
  for (const workcenterId of workcenterIds) {
    const real = duration.get(workcenterId);
    result.set(workcenterId, real ? (100 * (expected.get(workcenterId) ?? 0)) / real : 0);
  }
  return result;
}
