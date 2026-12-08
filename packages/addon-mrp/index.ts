// Public entry point: pure ports of Odoo 20 mrp.workorder and mrp.production
// computes. Implementation lives in lib/ and is private (packages/README.md).
// The state machines, workorder generation, time-tracking writes, backorders,
// unbuild, employee/session handling and ORM/DML are not ported; the
// docs/diff/mrp-*.md ledgers map every method to ported, gap or out of scope.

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

export type { ProductQtyInput } from './lib/production-qty';
export { computeProductQty } from './lib/production-qty';

export type {
  ProductionState,
  ProductionStateInput,
  ProductionStateMove,
} from './lib/production-state';
export { computeProductionState } from './lib/production-state';

export type {
  AvailableSlot,
  DateDeadlineInput,
  DateFinishedInput,
  FirstAvailableSlotResolver,
  WorkorderDuration,
} from './lib/production-dates';
export {
  calculateExpectedFinishedDate,
  computeDateDeadline,
  computeDateFinished,
} from './lib/production-dates';

export type {
  ComponentAvailabilityMove,
  ComponentsAvailabilityInput,
  ComponentsAvailabilityResult,
  ComponentsAvailabilityState,
} from './lib/components-availability';
export { computeComponentsAvailability } from './lib/components-availability';

export type { BomLineRef, BomRef, ProductionMoveRefs } from './lib/production-move';

export type {
  ExistingRawMove,
  MoveRawPlan,
  MoveRawPlanInput,
  MoveRawUpdate,
  MoveRawValues,
  MovesRawValuesInput,
} from './lib/move-raw';
export { getMovesRawValues, planMoveRawIds } from './lib/move-raw';

export type {
  ByproductRef,
  ExistingFinishedMove,
  FinishedBomRef,
  MoveFinishedDateUpdate,
  MoveFinishedPlan,
  MoveFinishedPlanInput,
  MoveFinishedValues,
  MovesFinishedValuesInput,
} from './lib/move-finished';
export { getMovesFinishedValues, planMoveFinishedIds } from './lib/move-finished';
