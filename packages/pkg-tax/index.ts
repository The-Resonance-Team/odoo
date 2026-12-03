/**
 * Pure tax computation, usable from the API and the browser: no I/O, no clock.
 * The only public entry point of this package (see packages/README.md).
 *
 * Scope: percent, division and fixed taxes, price included or excluded, special modes,
 * groups, `include_base_amount`, `is_base_affected`, `round_per_line`, one currency. Reverse charge
 * and `round_globally` throw a clear error until their tickets land.
 */

import { computeAll } from './lib/compute-all';
import { isPriceIncluded } from './lib/is-price-included';

import type {
  ComputeAllInput,
  ComputeAllResult,
  GroupTaxInput,
  SpecialMode,
  TaxData,
  TaxInput,
  TaxMode,
} from './lib/types';

export type {
  ComputeAllInput,
  ComputeAllResult,
  GroupTaxInput,
  SpecialMode,
  TaxData,
  TaxInput,
  TaxMode,
};
export { computeAll, isPriceIncluded };
