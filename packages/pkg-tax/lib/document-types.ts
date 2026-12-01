// Inputs and results of the document-level tax details (`_add_tax_details_in_base_line`,
// `_round_base_lines_tax_details`). Pure data: the caller supplies the rate and the currencies.

import type { GroupTaxInput, RoundingMethodInput, SpecialMode, TaxInput, TaxMode } from './types';

/** `res.currency`: `decimalPlaces` must be `ceil(log10(1 / rounding))` when `0 < rounding < 1`, else 0. */
export interface CurrencyInput {
  readonly id: number;
  readonly rounding: number;
  readonly decimalPlaces: number;
}

export interface CompanyInput {
  readonly currency: CurrencyInput;
  readonly taxCalculationRoundingMethod: RoundingMethodInput;
}

export interface BaseLineInput {
  readonly id: number;
  readonly priceUnit: number;
  readonly quantity: number;
  /** Percent, 0 when absent. */
  readonly discount?: number;
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  readonly currency: CurrencyInput;
  /** Foreign amount per unit of company currency. 0 is normalized to 1.0 like `_prepare_base_line_for_taxes_computation`. */
  readonly rate: number;
  readonly isRefund?: boolean;
  readonly specialMode?: SpecialMode;
  readonly documentTaxMode?: TaxMode | false | null;
  /** Taxes dropped from the computation, like `filter_tax_function`. */
  readonly excludedTaxIds?: readonly number[];
}

export interface BaseLineTaxData {
  readonly tax: TaxInput;
  /** The taxes whose base this tax's amount joins (`include_base_amount`). */
  readonly taxes: readonly TaxInput[];
  readonly groupTaxId: number | null;
  readonly batch: readonly TaxInput[];
  readonly priceInclude: boolean;
  readonly originalPriceInclude: boolean;
  /** Reverse charge is #70: always false. */
  readonly isReverseCharge: boolean;
  readonly rawTaxAmountCurrency: number;
  readonly rawTaxAmount: number;
  readonly rawBaseAmountCurrency: number;
  readonly rawBaseAmount: number;
  readonly taxAmountCurrency: number;
  readonly taxAmount: number;
  readonly baseAmountCurrency: number;
  readonly baseAmount: number;
}

export interface BaseLineTaxDetails {
  readonly rawTotalExcludedCurrency: number;
  readonly rawTotalExcluded: number;
  readonly rawTotalIncludedCurrency: number;
  readonly rawTotalIncluded: number;
  readonly totalExcludedCurrency: number;
  readonly totalExcluded: number;
  readonly totalIncludedCurrency: number;
  readonly totalIncluded: number;
  readonly deltaTotalExcludedCurrency: number;
  readonly deltaTotalExcluded: number;
  readonly taxesData: readonly BaseLineTaxData[];
}

export interface BaseLineWithDetails extends BaseLineInput {
  readonly taxDetails: BaseLineTaxDetails;
}

/** Internal mutable view: Odoo mutates `tax_details` while it rounds and distributes. */
export type Mutable<T> = { -readonly [K in keyof T]: T[K] };
export type WorkTaxData = Mutable<BaseLineTaxData>;
export interface WorkTaxDetails extends Mutable<Omit<BaseLineTaxDetails, 'taxesData'>> {
  taxesData: WorkTaxData[];
}
export interface WorkBaseLine extends BaseLineInput {
  taxDetails: WorkTaxDetails;
}

/** One entry of `_get_tax_details`' `taxes_data`: amounts are raw for `round_globally`. */
export interface TaxDetailsTaxData {
  readonly tax: TaxInput;
  readonly taxes: readonly TaxInput[];
  readonly groupTaxId: number | null;
  readonly batch: readonly TaxInput[];
  readonly baseAmount: number;
  readonly taxAmount: number;
  /** `_is_price_included(document_tax_mode, special_mode)`. */
  readonly priceInclude: boolean;
  /** `_is_price_included(document_tax_mode)`, without the special mode. */
  readonly originalPriceInclude: boolean;
  readonly isReverseCharge: boolean;
}

export interface TaxDetails {
  readonly totalExcluded: number;
  readonly totalIncluded: number;
  readonly taxesData: readonly TaxDetailsTaxData[];
}
