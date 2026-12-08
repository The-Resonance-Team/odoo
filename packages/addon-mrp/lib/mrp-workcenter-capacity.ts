// Pure ports of Odoo 20 mrp.workcenter capacity selection and the
// mrp.workcenter.capacity unit compute.
// Source: odoo-old/addons/mrp/models/mrp_workcenter.py:437-447,656-660.

import { computeQuantity, isZeroProductUnit, type UnitOfMeasure } from '@odoo/addon-uom';

export interface WorkcenterCapacityFields {
  readonly productId: bigint | null;
  readonly uomId: bigint;
  readonly capacity: number;
  readonly timeStart: number;
  readonly timeStop: number;
}

export interface GetCapacityInput {
  readonly capacities: readonly WorkcenterCapacityFields[];
  /** product.product passed to _get_capacity; null is the empty recordset. */
  readonly productId: bigint | null;
  /** product.uom_id; null when the product is empty. */
  readonly productUomId: bigint | null;
  /** uom.uom unit argument. */
  readonly unit: UnitOfMeasure;
  /** uom.uom records by id, to convert the capacity's own unit. */
  readonly uoms: ReadonlyMap<bigint, UnitOfMeasure>;
  readonly defaultCapacity?: number;
  readonly workcenterTimeStart: number;
  readonly workcenterTimeStop: number;
  /** 'Product Unit' precision for the conversion rounding. */
  readonly productUnitDigits: number;
}

export interface WorkcenterCapacity {
  readonly capacity: number;
  readonly timeStart: number;
  readonly timeStop: number;
}

// Python tuple ordering: False < True, lexicographic.
function compareKeys(left: readonly boolean[], right: readonly boolean[]): number {
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return left[index] ? 1 : -1;
  }
  return 0;
}

/**
 * _get_capacity (mrp_workcenter.py:437-447): the most specific capacity line
 * wins (product and its unit, then the unit alone, then the product's unit),
 * ties keep the input order; a zero capacity falls back to the default, and a
 * matching unit converts the capacity into the requested unit.
 */
export function getCapacity(input: GetCapacityInput): WorkcenterCapacity {
  const defaultCapacity = input.defaultCapacity ?? 1;
  const sortKey = (capacity: WorkcenterCapacityFields): boolean[] => [
    !(capacity.productId === input.productId && capacity.uomId === input.productUomId),
    !(capacity.productId === null && capacity.uomId === input.unit.id),
    !(capacity.productId === null && capacity.uomId === input.productUomId),
  ];

  let selected: WorkcenterCapacityFields | null = null;
  let selectedKey: boolean[] = [];
  for (const capacity of input.capacities) {
    const key = sortKey(capacity);
    if (selected === null || compareKeys(key, selectedKey) < 0) {
      selected = capacity;
      selectedKey = key;
    }
  }

  const matches =
    selected !== null &&
    (selected.productId === input.productId || selected.productId === null) &&
    (selected.uomId === input.productUomId || selected.uomId === input.unit.id);
  if (selected !== null && matches) {
    if (isZeroProductUnit(selected.capacity, 0)) {
      return {
        capacity: defaultCapacity,
        timeStart: selected.timeStart,
        timeStop: selected.timeStop,
      };
    }
    const fromUom = input.uoms.get(selected.uomId);
    if (fromUom === undefined) {
      throw new Error('Missing uom.uom record ' + selected.uomId + ' for a capacity line');
    }
    return {
      capacity: computeQuantity(fromUom, selected.capacity, input.unit, {
        digits: input.productUnitDigits,
      }),
      timeStart: selected.timeStart,
      timeStop: selected.timeStop,
    };
  }
  return {
    capacity: defaultCapacity,
    timeStart: input.workcenterTimeStart,
    timeStop: input.workcenterTimeStop,
  };
}

/** _positive_capacity (mrp_workcenter.py:647-650): capacity is non-negative. */
export function isCapacityNonNegative(capacity: number): boolean {
  return capacity >= 0;
}

/**
 * _compute_uom_id (mrp_workcenter.py:656-660): the product's unit, or the
 * default unit when the capacity applies to every product.
 */
export function computeCapacityUomId(
  productUomId: bigint | null,
  defaultUnitUomId: bigint,
): bigint {
  return productUomId ?? defaultUnitUomId;
}
