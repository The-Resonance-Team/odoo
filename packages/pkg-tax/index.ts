/**
 * Pure tax computation, usable from the API and the browser: no I/O, no clock.
 * The only public entry point of this package (see packages/README.md).
 *
 * Scope: tax totals summary with cash rounding, percent, division and fixed taxes, price included or excluded, special modes,
 * groups, `include_base_amount`, `is_base_affected`, `round_per_line` and `round_globally` (document
 * tax details with the delta distribution), in the document and company currencies. `computeAll` also
 * returns the repartition lines (accounts, tags, reverse charge) of each tax. A reverse-charge tax in a
 * document (`computeBaseLinesTaxDetails`) throws a clear error until its ticket lands.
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
import { floatRepr } from './lib/float-repr';
import { distributeDeltaAmountSmoothly } from './lib/distribute-delta';
import { getTaxDetails } from './lib/get-tax-details';
import { isPriceIncluded } from './lib/is-price-included';
import { computeBaseLinesTaxDetails } from './lib/round-base-lines';
import { getTaxTotalsSummary } from './lib/tax-totals-summary';

import type {
  BaseLineInput,
  BaseLineTaxData,
  BaseLineTaxDetails,
  BaseLineWithDetails,
  CashRoundingInput,
  CompanyInput,
  CurrencyInput,
  TaxDetails,
  TaxDetailsTaxData,
  TaxTotalsSubtotal,
  TaxTotalsSummary,
  TaxTotalsTaxGroup,
} from './lib/document-types';

import type {
  ComputeAllInput,
  ComputeAllResult,
  GroupTaxInput,
  OpaqueId,
  RepartitionLineInput,
  RoundingMethodInput,
  SpecialMode,
  TaxData,
  TaxGroupInput,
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
  CashRoundingInput,
  CompanyInput,
  CurrencyInput,
  GroupingFunction,
  GroupingKey,
  LineAggregate,
  OpaqueId,
  RepartitionLineInput,
  RoundingMethodInput,
  TaxDetails,
  TaxDetailsTaxData,
  TaxGroupInput,
  TaxTotalsSubtotal,
  TaxTotalsSummary,
  TaxTotalsTaxGroup,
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
  floatRepr,
  getTaxDetails,
  getTaxTotalsSummary,
  isPriceIncluded,
};
