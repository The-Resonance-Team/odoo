import type { BomLineRef, BomRef } from '@odoo/addon-mrp';
import type { UnitOfMeasure } from '@odoo/addon-uom';

import type { KitSalePriceInput } from '../index';

export const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
export const meter: UnitOfMeasure = { id: 2n, factor: 1, relativeFactor: 1 };
export const cm: UnitOfMeasure = { id: 3n, factor: 0.01, relativeFactor: 0.01 };
export const dozen: UnitOfMeasure = { id: 4n, factor: 12, relativeFactor: 12 };
export const pack6: UnitOfMeasure = { id: 5n, factor: 6, relativeFactor: 6 };

export const bomLine = (
  id: bigint,
  productId: bigint,
  productQty: number,
  overrides: Partial<BomLineRef> = {},
): BomLineRef => ({
  id,
  sequence: 1,
  productId,
  productQty,
  uom: unit,
  operationId: null,
  childBomId: null,
  childBomType: null,
  productType: 'consu',
  ...overrides,
});

export const bom = (id: bigint, lines: BomLineRef[], overrides: Partial<BomRef> = {}): BomRef => ({
  id,
  productQty: 1,
  uom: unit,
  lines,
  ...overrides,
});

export const baseInput = (overrides: Partial<KitSalePriceInput>): KitSalePriceInput => ({
  moveLines: [],
  movesById: new Map(),
  saleLinesById: new Map(),
  productsById: new Map(),
  phantomBomsByProduct: new Map(),
  uomDigits: 2,
  ...overrides,
});
