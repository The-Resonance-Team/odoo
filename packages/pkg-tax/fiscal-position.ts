/**
 * Fiscal positions: tax and account mapping (account/models/partner.py `map_tax`, `map_account`,
 * `_compute_tax_map`, `_compute_account_map`) and matching (`_get_fiscal_position`,
 * `_get_first_matching_fpos`, zip range helpers). Pure functions over opaque ids; the caller reads the
 * records. A separate entry file so that `index.ts` stays the tax computation (packages/README.md).
 */

export { getFiscalPosition } from './lib/fiscal-position-get';
export { getFirstMatchingFpos, hasVat } from './lib/fiscal-position-match';
export { computeAccountMap, computeTaxMap, mapAccount, mapTax } from './lib/fiscal-position-map';
export { convertZipValues, isValidZipRange, zipInRange } from './lib/fiscal-position-zip';
export type {
  AccountLineInput,
  DestTaxInput,
  FiscalCompanyInput,
  FiscalPartnerInput,
  FiscalPositionMatchInput,
  FiscalPositionInput,
  MappedTaxInput,
} from './lib/fiscal-position-types';
