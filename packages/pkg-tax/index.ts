/**
 * Pure tax computation, usable from the API and the browser: no I/O, no clock.
 * The only public entry point of this package (see packages/README.md).
 *
 * Tracer scope: percent taxes, price excluded, `round_per_line`, one currency.
 * Other tax kinds and rounding methods arrive in later tickets.
 */

import { computeAll } from './lib/compute-all';

import type { ComputeAllInput, ComputeAllResult, PercentTax, TaxData } from './lib/types';

export type { ComputeAllInput, ComputeAllResult, PercentTax, TaxData };
export { computeAll };
