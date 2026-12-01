/**
 * Pure tax computation, usable from the API and the browser: no I/O, no clock.
 * The only public entry point of this package (see packages/README.md).
 *
 * Scope: percent, division and fixed taxes, price included or excluded, special modes,
 * groups, `include_base_amount`, `is_base_affected`, `round_per_line` and `round_globally` (document
 * tax details with the delta distribution), in the document and company currencies. Reverse charge
 * throws a clear error until its ticket lands.
 */

import {
  aggregateBaseLineTaxDetails,
  type AmountField,
  type AmountValues,
  type GroupingFunction,
  type GroupingKey,
  type LineAggregate,
} from './lib/aggregate';
import { computeAll } from './lib/compute-all';
import { distributeDeltaAmountSmoothly } from './lib/distribute-delta';
import { getTaxDetails } from './lib/get-tax-details';
import { isPriceIncluded } from './lib/is-price-included';
import { computeBaseLinesTaxDetails } from './lib/round-base-lines';

import type {
  BaseLineInput,
  BaseLineTaxData,
  BaseLineTaxDetails,
  BaseLineWithDetails,
  CompanyInput,
  CurrencyInput,
  TaxDetails,
  TaxDetailsTaxData,
} from './lib/document-types';

import type {
  ComputeAllInput,
  ComputeAllResult,
  GroupTaxInput,
  RoundingMethodInput,
  SpecialMode,
  TaxData,
  TaxInput,
  TaxMode,
} from './lib/types';

export type {
  AmountField,
  AmountValues,
  BaseLineInput,
  BaseLineTaxData,
  BaseLineTaxDetails,
  BaseLineWithDetails,
  CompanyInput,
  CurrencyInput,
  GroupingFunction,
  GroupingKey,
  LineAggregate,
  RoundingMethodInput,
  TaxDetails,
  TaxDetailsTaxData,
  ComputeAllInput,
  ComputeAllResult,
  GroupTaxInput,
  SpecialMode,
  TaxData,
  TaxInput,
  TaxMode,
};
export {
  aggregateBaseLineTaxDetails,
  computeAll,
  computeBaseLinesTaxDetails,
  distributeDeltaAmountSmoothly,
  getTaxDetails,
  isPriceIncluded,
};
