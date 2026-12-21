// Shared test fixtures. Expected values are transcribed from the Odoo 20
// source cited in each test file; this module holds no expectation.
import type { UnitOfMeasure } from '@odoo/addon-uom';
import type { RateRow } from '@odoo/pkg-currency';

export const unit: UnitOfMeasure = { id: 1n, factor: 1 };
export const dozen: UnitOfMeasure = { id: 2n, factor: 12 };

export function rateRow(overrides: Partial<RateRow> & Pick<RateRow, 'currency' | 'rate'>): RateRow {
  return { company: 1n, day: '2026-01-01', ...overrides };
}
