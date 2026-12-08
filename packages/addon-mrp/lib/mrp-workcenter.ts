// Pure port of the Odoo 20 mrp.workcenter capacity selection used by
// mrp.workorder._get_duration_expected.
// Source: odoo-old/addons/mrp/models/mrp_workcenter.py
//   _get_capacity :437-447
//
// _get_capacity picks the most specific mrp.workcenter.capacity line for a
// product/unit pair and returns its capacity with the setup/cleanup times of
// that line, or the workcenter defaults when no line applies. Lines, products
// and units are plain values here: no recordset, ORM cache or database access.

import { computeQuantity, floatIsZero, type UnitOfMeasure } from '@odoo/addon-uom';

/** One mrp.workcenter.capacity line. */
export interface WorkcenterCapacityRule {
  /** product_id; null means the line applies to every product. */
  readonly productId: bigint | null;
  /** uom_id (required). */
  readonly uom: UnitOfMeasure;
  /** capacity: pieces produced in parallel; non-negative by the SQL constraint. */
  readonly capacity: number;
  /** time_start: setup minutes. */
  readonly timeStart: number;
  /** time_stop: cleanup minutes. */
  readonly timeStop: number;
}

export interface WorkcenterCapacityInput {
  /** workcenter.capacity_ids. */
  readonly rules: readonly WorkcenterCapacityRule[];
  /** The product to produce; null is Odoo's empty product recordset. */
  readonly productId: bigint | null;
  /** product.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** The unit to express the capacity in; null is Odoo's empty unit recordset. */
  readonly unit: UnitOfMeasure | null;
  /** 'Product Unit' decimal precision, used by uom._compute_quantity. */
  readonly digits: number;
  /** workcenter.time_start when no capacity line applies. */
  readonly timeStart: number;
  /** workcenter.time_stop when no capacity line applies. */
  readonly timeStop: number;
  /** The default_capacity argument; Odoo defaults to 1. */
  readonly defaultCapacity?: number;
}

/** The (capacity, setup, cleanup) triple _get_capacity returns. */
export interface WorkcenterCapacity {
  readonly capacity: number;
  readonly setup: number;
  readonly cleanup: number;
}

function hasUom(rule: WorkcenterCapacityRule, uom: UnitOfMeasure | null): boolean {
  return uom !== null && rule.uom.id === uom.id;
}

// The key is the tuple of negations Odoo sorts on: a line matching the product
// and its unit first, then a product-less line on the workorder unit, then a
// product-less line on the product unit. Python's sort is stable, so equal
// keys keep the capacity_ids order; so does Array.prototype.sort.
function sortKey(rule: WorkcenterCapacityRule, input: WorkcenterCapacityInput): number {
  const first = rule.productId === input.productId && hasUom(rule, input.productUom);
  const second = rule.productId === null && hasUom(rule, input.unit);
  const third = rule.productId === null && hasUom(rule, input.productUom);
  return (first ? 0 : 1) * 4 + (second ? 0 : 1) * 2 + (third ? 0 : 1);
}

/**
 * _get_capacity (mrp_workcenter.py:437-447): the selected capacity line gives
 * its own capacity (converted to the workorder unit, rounded UP at the
 * Product Unit precision) and setup/cleanup times; a zero capacity falls back
 * to default_capacity with the line's times; without a matching line the
 * workcenter times are used.
 */
export function getWorkcenterCapacity(input: WorkcenterCapacityInput): WorkcenterCapacity {
  const defaultCapacity = input.defaultCapacity ?? 1;
  const fallback: WorkcenterCapacity = {
    capacity: defaultCapacity,
    setup: input.timeStart,
    cleanup: input.timeStop,
  };
  const [rule] = [...input.rules].sort(
    (left, right) => sortKey(left, input) - sortKey(right, input),
  );
  if (!rule) return fallback;

  const productMatches =
    rule.productId === null || (input.productId !== null && rule.productId === input.productId);
  const uomMatches = rule.uom.id === input.productUom.id || hasUom(rule, input.unit);
  if (!productMatches || !uomMatches) return fallback;

  if (floatIsZero(rule.capacity, { precisionDigits: 0 })) {
    return { capacity: defaultCapacity, setup: rule.timeStart, cleanup: rule.timeStop };
  }
  return {
    // Odoo passes no rounding method here, so _compute_quantity uses its
    // Odoo 20 default, UP (mrp_workcenter.py:446, uom_uom.py:142-148).
    capacity: computeQuantity(rule.uom, rule.capacity, input.unit, {
      digits: input.digits,
    }),
    setup: rule.timeStart,
    cleanup: rule.timeStop,
  };
}
