// Public entry point: pure ports of Odoo 20 mrp.workorder behaviour
// (addons/mrp/models/mrp_workorder.py) and the mrp.workcenter capacity
// selection its expected duration reads. Implementation lives in lib/ and is
// private (packages/README.md). The workorder state actions, time-tracking
// writes, employee/session handling and ORM/DML are not ported.

export type {
  WorkcenterCapacity,
  WorkcenterCapacityInput,
  WorkcenterCapacityRule,
} from './lib/mrp-workcenter';
export { getWorkcenterCapacity } from './lib/mrp-workcenter';

export type { WorkorderState, WorkorderStateInput } from './lib/mrp-workorder-state';
export { computeWorkorderState } from './lib/mrp-workorder-state';

export type {
  DurationExpectedInput,
  DurationInput,
  DurationResult,
  ProgressInput,
  RemainingTimeInput,
  WorkcenterRef,
} from './lib/mrp-workorder-duration';
export {
  computeDuration,
  computeDurationExpected,
  computeProgress,
  computeRemainingTime,
} from './lib/mrp-workorder-duration';

export type {
  ActualDurationEntry,
  DurationOptions,
  TimeTrackingEntry,
} from './lib/mrp-workorder-time';
export { getActualDuration, getDuration } from './lib/mrp-workorder-time';
