import type { BomLineRef, BomRef, UnitOfMeasure } from '../index';

// Odoo UoMs are plain values here: a canonical id and an already-resolved
// factor (see @odoo/addon-uom).

export const UNIT: UnitOfMeasure = { id: 1001n, factor: 1 };
export const DOZEN: UnitOfMeasure = { id: 1002n, factor: 12 };

/** One mrp.bom.line; the fields explodeBom does not read keep Odoo defaults. */
export function bomLine(
  id: bigint,
  productId: bigint,
  productQty: number,
  uom: UnitOfMeasure = UNIT,
): BomLineRef {
  return {
    id,
    sequence: 10,
    productId,
    productQty,
    uom,
    operationId: null,
    childBomId: null,
    childBomType: null,
    productType: 'consu',
  };
}

/** One mrp.bom. */
export function bom(
  id: bigint,
  productQty: number,
  uom: UnitOfMeasure,
  lines: readonly BomLineRef[],
): BomRef {
  return { id, productQty, uom, lines };
}
