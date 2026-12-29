// Plain-value fixtures for the pos_mrp ports: BoMs, BoM lines and UoMs.
import type { BomLineRef, BomRef, UnitOfMeasure } from '../index';

export const unit: UnitOfMeasure = { id: 1n, factor: 1 };
export const dozen: UnitOfMeasure = { id: 2n, factor: 12 };

export function makeBomLine(
  overrides: Partial<BomLineRef> & Pick<BomLineRef, 'id' | 'productId'>,
): BomLineRef {
  return {
    sequence: 1,
    productQty: 1,
    uom: unit,
    operationId: null,
    childBomId: null,
    childBomType: null,
    productType: 'consu',
    ...overrides,
  };
}

export function makeBom(
  id: bigint,
  lines: readonly BomLineRef[],
  overrides: Partial<BomRef> = {},
): BomRef {
  return { id, productQty: 1, uom: unit, lines, ...overrides };
}
