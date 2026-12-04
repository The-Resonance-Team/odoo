/**
 * Fiscal positions: tax and account mapping (account/models/partner.py `map_tax`, `map_account`,
 * `_compute_tax_map`, `_compute_account_map`). Pure functions over opaque ids; the caller reads the
 * records. A separate entry file so that `index.ts` stays the tax computation (packages/README.md).
 */

export { computeAccountMap, computeTaxMap, mapAccount, mapTax } from './lib/fiscal-position-map';
export type {
  AccountLineInput,
  DestTaxInput,
  FiscalPositionInput,
  MappedTaxInput,
} from './lib/fiscal-position-types';
