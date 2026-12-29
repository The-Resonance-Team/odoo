import type { UnitOfMeasure } from '@odoo/addon-uom';

// Plain uom.uom values: identity, factor and optional relative factor.
export const unit: UnitOfMeasure = { id: 1n, factor: 1 };
export const dozen: UnitOfMeasure = { id: 2n, factor: 12 };
export const kg: UnitOfMeasure = { id: 3n, factor: 1 };
export const gram: UnitOfMeasure = { id: 4n, factor: 0.001 };
