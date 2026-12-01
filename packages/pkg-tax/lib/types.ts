// Tracer scope of `account.tax`: only the fields that percent, price-excluded taxes read.

export interface PercentTax {
  readonly id: number;
  readonly sequence: number;
  /** Percentage as in Odoo's `amount` (10 means 10%). */
  readonly amount: number;
  readonly amountType: 'percent';
  readonly priceInclude: false;
  readonly includeBaseAmount: false;
}

export interface ComputeAllInput {
  readonly priceUnit: number;
  readonly quantity: number;
  readonly taxes: readonly PercentTax[];
  /** Currency rounding, `res.currency.rounding`. Defaults to 0.01 like `_get_tax_details`. */
  readonly precisionRounding?: number;
  /** Only `round_per_line` is supported in the tracer. */
  readonly roundingMethod?: 'round_per_line';
  /** Taxes dropped from the computation, like `filter_tax_function`. */
  readonly excludedTaxIds?: readonly number[];
}

export interface TaxData {
  readonly taxId: number;
  readonly baseAmount: number;
  readonly taxAmount: number;
}

export interface ComputeAllResult {
  readonly totalExcluded: number;
  readonly totalIncluded: number;
  readonly taxesData: readonly TaxData[];
}
