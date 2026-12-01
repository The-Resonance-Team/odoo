// Fields of `account.tax` that the computation reads. Flat tax lists only: group taxes and
// `include_base_amount` arrive in the next slice of #68 and are rejected with a clear error.

export type TaxMode = 'tax_included' | 'tax_excluded';

export type SpecialMode = false | 'total_excluded' | 'total_included';

export interface TaxInput {
  readonly id: number;
  readonly sequence: number;
  /** Amount as in Odoo's `amount` (10 means 10%; for `fixed` the amount per unit). */
  readonly amount: number;
  readonly amountType: 'percent' | 'division' | 'fixed';
  /** `price_include_override`: forces the mode of this tax. Null or absent means "follow the document or company". */
  readonly priceIncludeOverride?: TaxMode | null;
  /** `company_id.account_price_include`, which feeds the derived `price_include`. Odoo's default is `tax_excluded`. */
  readonly companyPriceInclude?: TaxMode;
  /** Must be false in this slice. */
  readonly includeBaseAmount: boolean;
  /** Odoo's field default is true. It has no effect while no tax has `includeBaseAmount`. */
  readonly isBaseAffected?: boolean;
  /** Reverse-charge taxes (#70). Such a tax is never price included; computing with one throws. */
  readonly hasNegativeFactor?: boolean;
}

export interface ComputeAllInput {
  readonly priceUnit: number;
  readonly quantity: number;
  readonly taxes: readonly TaxInput[];
  /** Currency rounding, `res.currency.rounding`. Defaults to 0.01 like `_get_tax_details`. */
  readonly precisionRounding?: number;
  /** Only `round_per_line` is supported; `round_globally` throws (#69). */
  readonly roundingMethod?: 'round_per_line' | 'round_globally';
  /** Taxes dropped from the computation, like `filter_tax_function`. */
  readonly excludedTaxIds?: readonly number[];
  /** `compute_all`'s `force_price_include` context (true: `total_included`, false: `total_excluded`) and `handle_price_include=False` (`total_excluded`). */
  readonly specialMode?: SpecialMode;
  /** The tax mode of the document (`document_tax_mode`). */
  readonly documentTaxMode?: TaxMode | false | null;
}

export interface TaxData {
  readonly taxId: number;
  readonly baseAmount: number;
  readonly taxAmount: number;
  /** `taxes[].price_include` of `compute_all`: `_is_price_included(document_tax_mode)`, without the special mode. */
  readonly priceInclude: boolean;
}

export interface ComputeAllResult {
  readonly totalExcluded: number;
  readonly totalIncluded: number;
  readonly taxesData: readonly TaxData[];
}
