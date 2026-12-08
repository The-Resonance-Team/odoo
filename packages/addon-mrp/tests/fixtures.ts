// Shared plain-value fixtures for the mrp.production compute tests.
import type { UnitOfMeasure } from '@odoo/addon-uom';

import type {
  BomLineRef,
  BomRef,
  ByproductRef,
  ExistingFinishedMove,
  ExistingRawMove,
  FinishedBomRef,
  ProductionMoveRefs,
} from '../index';

// uom_data.xml reference units: Units (factor 1), Dozens (12).
export const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
export const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };

export const production = (overrides: Partial<ProductionMoveRefs> = {}): ProductionMoveRefs => ({
  id: 100n,
  name: 'MO0001',
  origin: null,
  orderpointId: null,
  dateStart: new Date('2026-01-01T08:00:00Z'),
  dateFinished: new Date('2026-01-01T09:00:00Z'),
  dateDeadline: new Date('2026-01-05T00:00:00Z'),
  pickingTypeId: 20n,
  locationSrcId: 30n,
  locationDestId: 31n,
  productionLocationId: 32n,
  productionGroupId: null,
  companyId: 1n,
  referenceIds: [5n],
  propagateCancel: true,
  sourceWarehouseId: 40n,
  destWarehouseId: 41n,
  ...overrides,
});

export const bomLine = (overrides: Partial<BomLineRef> = {}): BomLineRef => ({
  id: 1n,
  sequence: 1,
  productId: 10n,
  productQty: 2,
  uom: unit,
  operationId: null,
  childBomId: null,
  childBomType: null,
  productType: 'consu',
  ...overrides,
});

export const bom = (overrides: Partial<BomRef> = {}): BomRef => ({
  id: 50n,
  productQty: 4,
  uom: unit,
  lines: [
    bomLine({ id: 1n, productId: 10n, productQty: 2 }),
    bomLine({ id: 2n, productId: 11n, productQty: 4 }),
  ],
  ...overrides,
});

export const existingRawMove = (overrides: Partial<ExistingRawMove> = {}): ExistingRawMove => ({
  id: 1n,
  bomLineId: null,
  bomId: null,
  ...overrides,
});

export const byproduct = (overrides: Partial<ByproductRef> = {}): ByproductRef => ({
  id: 80n,
  productId: 12n,
  productQty: 2,
  uom: unit,
  operationId: null,
  costShare: 0,
  ...overrides,
});

export const finishedBom = (overrides: Partial<FinishedBomRef> = {}): FinishedBomRef => ({
  productQty: 4,
  uom: unit,
  byproducts: [],
  ...overrides,
});

export const existingFinishedMove = (
  overrides: Partial<ExistingFinishedMove> = {},
): ExistingFinishedMove => ({
  id: 1n,
  date: null,
  dateDeadline: null,
  ...overrides,
});
