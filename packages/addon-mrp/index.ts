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

// Master data (mrp.bom, mrp.workcenter, mrp.routing.workcenter). The capacity
// selection of mrp-workcenter duplicates _get_capacity with getCapacity; the
// output type of the latter is exported as WorkcenterCapacityResult.
export type {
  ComponentCountInput,
  ExplodedBomData,
  ExplodedBomLine,
  SubassemblyCountInput,
} from './lib/mrp-bom-counts';
export {
  computeComponentCount,
  computeOperationCount,
  computeSubassemblyCount,
  explodeBomLines,
} from './lib/mrp-bom-counts';

export type { BomCycleBom, BomCycleError, BomCycleGraph, BomCycleLine } from './lib/mrp-bom-cycle';
export { findBomCycle } from './lib/mrp-bom-cycle';

// The quantity-carrying BoM explosion (mrp.bom.explode). _get_exploded_bom_data
// is explodeBomLines above; docs/diff/mrp-explosion.md maps both.
export type {
  BomExplosion,
  BomExplosionBom,
  BomExplosionInput,
  BomExplosionLine,
} from './lib/mrp-bom-explosion';
export { explodeBom } from './lib/mrp-bom-explosion';

export type {
  BomByproductCheck,
  BomLinesCheckInput,
  BomLinesError,
} from './lib/mrp-bom-validation';
export { checkBomLines } from './lib/mrp-bom-validation';

export type { BatchSizeBom, KitOrderpointCheckInput } from './lib/mrp-bom-checks';
export {
  findInvalidBomLineVariantValueIds,
  findKitOrderpointConflict,
  isBomLineProductQtyValid,
  isBomProductQtyValid,
  isValidBatchSize,
} from './lib/mrp-bom-checks';

export type {
  OeeTimeGroup,
  OpenProductivityLog,
  PerformanceGroup,
  ProductivityLogDuration,
  WorkcenterWorkorderCounts,
  WorkcenterWorkingState,
  WorkorderLateCount,
  WorkorderStateGroup,
} from './lib/mrp-workcenter-counts';
export {
  computeBlockedTime,
  computeOee,
  computePerformance,
  computeProductiveTime,
  computeWorkorderCounts,
  computeWorkingStates,
} from './lib/mrp-workcenter-counts';

export type { UnitOfMeasure } from '@odoo/addon-uom';

export type { GetCapacityInput, WorkcenterCapacityFields } from './lib/mrp-workcenter-capacity';
export type { WorkcenterCapacity as WorkcenterCapacityResult } from './lib/mrp-workcenter-capacity';
export {
  computeCapacityUomId,
  getCapacity,
  isCapacityNonNegative,
} from './lib/mrp-workcenter-capacity';

export { isOwnAlternativeWorkcenter } from './lib/mrp-workcenter-checks';

export type {
  ProductivityDurationInput,
  ProductivityLossInput,
  TimeLogUser,
} from './lib/mrp-workcenter-time';
export {
  computeProductivityDuration,
  convertToDuration,
  findDuplicateOpenTimeLogUserIds,
} from './lib/mrp-workcenter-time';

export type {
  HistoricalWorkorderTime,
  OperationTotals,
  OperationTotalsInput,
  RoutingWorkorderCountGroup,
  TimeCycleInput,
} from './lib/mrp-routing';
export {
  computeOperationCost,
  computeOperationTotals,
  computeRoutingWorkorderCounts,
  computeTimeCycle,
  hasCyclicDependencies,
} from './lib/mrp-routing';
