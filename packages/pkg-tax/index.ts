/**
 * Pure tax computation, usable from the API and the browser: no I/O, no clock.
 * The only public entry point of this package (see packages/README.md).
 *
 * Scope: tax totals summary with cash rounding, percent, division and fixed taxes, price included or excluded, special modes,
 * groups, `include_base_amount`, `is_base_affected`, `round_per_line` and `round_globally` (document
 * tax details with the delta distribution), in the document and company currencies. `computeAll` also
 * returns the repartition lines (accounts, tags, reverse charge, cash-basis flag) of each tax, and
 * `addAccountingDataInBaseLinesTaxDetails` does the same for a document, with the accounting grouping keys.
 */

import {
  aggregateBaseLines,
  aggregateBaseLineTaxDetails,
  type AmountField,
  type AmountValues,
  type DocumentAggregate,
  type GroupingFunction,
  type GroupingKey,
  type LineAggregate,
} from './lib/aggregate';
import {
  addAccountingDataInBaseLinesTaxDetails,
  type AccountingDataOptions,
} from './lib/accounting-document';
import { computeAll } from './lib/compute-all';
import { floatRepr } from './lib/float-repr';
import { distributeDeltaAmountSmoothly } from './lib/distribute-delta';
import { excludeTaxGroupsFromTaxTotalsSummary } from './lib/exclude-tax-groups';
import { getTaxDetails } from './lib/get-tax-details';
import { isPriceIncluded } from './lib/is-price-included';
import { computeBaseLinesTaxDetails } from './lib/round-base-lines';
import { getTaxTotalsSummary } from './lib/tax-totals-summary';

import type {
  AnalyticDistribution,
  BaseLineGroupingKey,
  BaseLineInput,
  BaseLineTaxData,
  BaseLineTaxRepData,
  BaseLineTaxDetails,
  BaseLineWithDetails,
  CashRoundingInput,
  CompanyInput,
  CurrencyInput,
  TaxDetails,
  TaxDetailsTaxData,
  TaxTotalsSubtotal,
  TaxTotalsSummary,
  TaxRepGroupingKey,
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
  TaxExigibility,
  TaxGroupInput,
  TaxInput,
  TaxMode,
} from './lib/types';

export type {
  AccountingDataOptions,
  AmountField,
  AmountValues,
  AnalyticDistribution,
  BaseLineGroupingKey,
  BaseLineInput,
  BaseLineTaxData,
  BaseLineTaxRepData,
  BaseLineTaxDetails,
  BaseLineWithDetails,
  CashRoundingInput,
  CompanyInput,
  CurrencyInput,
  DocumentAggregate,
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
  TaxExigibility,
  TaxInput,
  TaxMode,
  TaxRepGroupingKey,
};
export {
  TAX_OPTION_CATALOG,
  TaxOptionError,
  optionsForCountry,
  validateOptionSet,
} from './lib/tax-options';
export type {
  TaxOptionDefinition,
  TaxOptionErrorCode,
  TaxOptionId,
  TaxOptionSeam,
} from './lib/tax-options';
export { hooksForOptions, optionLineFilter } from './lib/tax-option-effects';
export type { TaxOptionContext } from './lib/tax-option-effects';
export {
  addAccountingDataInBaseLinesTaxDetails,
  aggregateBaseLines,
  aggregateBaseLineTaxDetails,
  computeAll,
  computeBaseLinesTaxDetails,
  distributeDeltaAmountSmoothly,
  excludeTaxGroupsFromTaxTotalsSummary,
  floatRepr,
  getTaxDetails,
  getTaxTotalsSummary,
  isPriceIncluded,
};
