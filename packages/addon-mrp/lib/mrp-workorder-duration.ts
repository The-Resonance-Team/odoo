// Pure ports of the Odoo 20 mrp.workorder duration computes.
// Source: odoo-old/addons/mrp/models/mrp_workorder.py
//   _compute_duration_expected :325-328
//   _get_duration_expected     :896-916
//   _compute_duration          :331-338
//   _compute_remaining_time    :295-300
//   _compute_progress          :408-415
//
// Plain values only: no recordset, ORM cache or database. uom.compare and
// float_round are @odoo/addon-uom; capacity selection is mrp-workcenter.ts and
// Python's round is round-two.ts.

import { floatRound, type UnitOfMeasure } from '@odoo/addon-uom';

import { getWorkcenterCapacity, type WorkcenterCapacityRule } from './mrp-workcenter';
import type { WorkorderState } from './mrp-workorder-state';
import { roundTwo } from './round-two';

/** The mrp.workcenter fields _get_capacity and _get_duration_expected read. */
export interface WorkcenterRef {
  /** time_efficiency, a percentage. */
  readonly timeEfficiency: number;
  /** time_start: default setup minutes. */
  readonly timeStart: number;
  /** time_stop: default cleanup minutes. */
  readonly timeStop: number;
  /** capacity_ids. */
  readonly capacityRules: readonly WorkcenterCapacityRule[];
}

export interface DurationExpectedInput {
  /** workorder.state; done and cancel keep the stored duration. */
  readonly state: WorkorderState;
  /** The stored duration_expected, kept for done/cancel and read by the no-operation branch. */
  readonly durationExpected: number;
  /** workcenter_id; null when the workorder has no workcenter. */
  readonly workcenter: WorkcenterRef | null;
  /** production_id.product_id; null is Odoo's empty product recordset. */
  readonly productId: bigint | null;
  /** production_id.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** production_id.uom_id; null is Odoo's empty unit recordset. */
  readonly unit: UnitOfMeasure | null;
  /** 'Product Unit' decimal precision. */
  readonly digits: number;
  /** production_bom_id.product_qty. */
  readonly bomProductQty: number;
  /** workorder.qty_to_produce. */
  readonly qtyToProduce: number;
  /** operation_id.time_cycle; null when operation_id is empty. */
  readonly operationTimeCycle: number | null;
  /** The `ratio` argument of _get_duration_expected; defaults to 1. */
  readonly ratio?: number;
  /** The `alternative_workcenter` argument; null or absent for none. */
  readonly alternativeWorkcenter?: WorkcenterRef | null;
}

// Python raises ZeroDivisionError here; JS would return Infinity.
function requireEfficiency(workcenter: WorkcenterRef): number {
  if (workcenter.timeEfficiency === 0) {
    throw new Error('float division by zero: workcenter time efficiency is zero');
  }
  return workcenter.timeEfficiency;
}

function requireCapacity(capacity: number): number {
  if (capacity === 0) {
    throw new Error('float division by zero: workcenter capacity is zero');
  }
  return capacity;
}

function capacityOf(workcenter: WorkcenterRef, input: DurationExpectedInput) {
  return getWorkcenterCapacity({
    rules: workcenter.capacityRules,
    productId: input.productId,
    productUom: input.productUom,
    unit: input.unit,
    digits: input.digits,
    timeStart: workcenter.timeStart,
    timeStop: workcenter.timeStop,
    // production_bom_id.product_qty or 1
    defaultCapacity: input.bomProductQty || 1,
  });
}

/**
 * _compute_duration_expected (mrp_workorder.py:325-328) with
 * _get_duration_expected (mrp_workorder.py:896-916):
 *
 * - done/cancel workorders keep the stored duration;
 * - without a workcenter the stored duration is returned;
 * - without an operation, only the workcenter efficiency is applied around the
 *   stored duration (the workcenter setup/cleanup are removed then re-added);
 * - with an operation, the capacity gives the cycle count (rounded UP) and the
 *   duration is setup + cleanup + cycles * time_cycle, scaled by the ratio and
 *   the workcenter efficiency;
 * - an alternative workcenter keeps the per-cycle working duration computed
 *   from the original one and re-applies it with the alternative capacity,
 *   efficiency and times.
 */
export function computeDurationExpected(input: DurationExpectedInput): number {
  if (input.state === 'done' || input.state === 'cancel') return input.durationExpected;
  const workcenter = input.workcenter;
  if (!workcenter) return input.durationExpected;

  const ratio = input.ratio ?? 1;
  const { capacity, setup, cleanup } = capacityOf(workcenter, input);

  if (input.operationTimeCycle === null) {
    const efficiency = requireEfficiency(workcenter);
    let working = ((input.durationExpected - setup - cleanup) * efficiency) / 100;
    if (working < 0) working = 0;
    return setup + cleanup + (working * ratio * 100) / efficiency;
  }

  const cycleNumber = floatRound(input.qtyToProduce / requireCapacity(capacity), {
    precisionDigits: 0,
    roundingMethod: 'UP',
  });

  const alternative = input.alternativeWorkcenter;
  if (alternative) {
    const efficiency = requireEfficiency(workcenter);
    let working = ((input.durationExpected - setup - cleanup) * efficiency) / (100 * cycleNumber);
    if (working < 0) working = 0;
    const alternativeCapacity = capacityOf(alternative, input);
    const alternativeCycleNumber = floatRound(
      input.qtyToProduce / requireCapacity(alternativeCapacity.capacity),
      { precisionDigits: 0, roundingMethod: 'UP' },
    );
    return (
      alternativeCapacity.setup +
      alternativeCapacity.cleanup +
      (alternativeCycleNumber * working * ratio * 100) / requireEfficiency(alternative)
    );
  }

  return (
    setup +
    cleanup +
    (cycleNumber * input.operationTimeCycle * ratio * 100) / requireEfficiency(workcenter)
  );
}

export interface DurationInput {
  /** The workorder's getDuration() total, in minutes. */
  readonly duration: number;
  readonly qtyProduced: number;
  readonly durationExpected: number;
}

export interface DurationResult {
  readonly duration: number;
  /** duration_unit: real minutes per produced unit, rounded to 2. */
  readonly durationUnit: number;
  /** duration_percent: an Integer field, so the deviation is truncated. */
  readonly durationPercent: number;
}

/**
 * _compute_duration (mrp_workorder.py:331-338): the real duration, its
 * per-unit value (at least one unit) and the deviation from the expected one.
 * The deviation is assigned to an Integer field, which Odoo truncates toward
 * zero after clamping to the int32 range.
 */
export function computeDuration(input: DurationInput): DurationResult {
  const durationUnit = roundTwo(input.duration / Math.max(input.qtyProduced, 1));
  let durationPercent = 0;
  if (input.durationExpected) {
    const deviation = (100 * (input.durationExpected - input.duration)) / input.durationExpected;
    durationPercent = Math.trunc(Math.max(-2147483648, Math.min(2147483647, deviation)));
  }
  return { duration: input.duration, durationUnit, durationPercent };
}

export interface RemainingTimeInput {
  readonly state: WorkorderState;
  readonly durationExpected: number;
  readonly duration: number;
}

/** _compute_remaining_time (mrp_workorder.py:295-300): 0 once done or cancelled. */
export function computeRemainingTime(input: RemainingTimeInput): number {
  if (input.state === 'done' || input.state === 'cancel') return 0;
  return input.durationExpected - input.duration;
}

export interface ProgressInput {
  readonly state: WorkorderState;
  readonly duration: number;
  readonly durationExpected: number;
}

/** _compute_progress (mrp_workorder.py:408-415): 100 when done, else duration over expected. */
export function computeProgress(input: ProgressInput): number {
  if (input.state === 'done') return 100;
  if (!input.durationExpected) return 0;
  return (input.duration * 100) / input.durationExpected;
}
