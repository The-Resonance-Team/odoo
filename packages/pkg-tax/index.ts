/**
 * Pure tax computation, usable from the API and the browser: no I/O, no clock.
 * The only public entry point of this package (see packages/README.md).
 *
 * Scope: percent, division and fixed taxes, price included or excluded, special modes,
 * `round_per_line`, one currency, flat tax lists. Groups, `include_base_amount`, reverse charge
 * and `round_globally` throw a clear error until their tickets land.
 */

import { computeAll } from './lib/compute-all';
import { isPriceIncluded } from './lib/is-price-included';

import type {
  ComputeAllInput,
  ComputeAllResult,
  SpecialMode,
  TaxData,
  TaxInput,
  TaxMode,
} from './lib/types';

export type { ComputeAllInput, ComputeAllResult, SpecialMode, TaxData, TaxInput, TaxMode };
export { computeAll, isPriceIncluded };
