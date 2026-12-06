/**
 * Date-versioned tax rates (ADR 0011): selects the rate version in effect on
 * an explicit document date. Pure functions over plain data; the caller reads
 * the tax and its versions. Intentional new behavior, not Odoo parity. A
 * separate entry file so that `index.ts` stays the tax computation
 * (packages/README.md), like `fiscal-position.ts` and `python-sum.ts`.
 */

export {
  TaxRateVersionError,
  assertValidDate,
  selectTaxForDate,
  selectTaxRateVersion,
} from './lib/rate-version';
export { selectGroupTaxForDate } from './lib/rate-version-group';
export { previewTaxRateVersions } from './lib/rate-version-preview';
export type {
  GroupTaxRateVersionInput,
  LeafTaxRateVersionInput,
  TaxRateVersionDates,
  TaxRateVersionErrorCode,
  TaxRateVersionInput,
} from './lib/rate-version';
