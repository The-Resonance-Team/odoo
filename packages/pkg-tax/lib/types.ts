import type { TaxOptionId } from './tax-options';

// Fields of `account.tax` that the computation reads. A group tax carries its children inline;
// a group inside a group is rejected with a clear error, as Odoo rejects it on write.

import type { FormulaDecodedInfo } from './formula/check';
import type { FormulaFieldMap } from './formula/context';

export type TaxMode = 'tax_included' | 'tax_excluded';

export type TaxExigibility = 'on_invoice' | 'on_payment';

export type RoundingMethodInput = 'round_per_line' | 'round_globally';

export type SpecialMode = false | 'total_excluded' | 'total_included';

/** `account.tax.group` fields that `_get_tax_totals_summary` reads. */
export interface TaxGroupInput {
  readonly id: number;
  readonly name: string;
  readonly sequence: number;
  /** `preceding_subtotal`: the label of the subtotal the group's tax amount is added after. Null (Odoo's False) or empty means "Untaxed Amount". */
  readonly precedingSubtotal: string | null;
  /** `pos_receipt_label`: Odoo's False (empty) is null. */
  readonly posReceiptLabel: string | null;
}

/** An account or tag id supplied by the caller. pkg-tax never looks it up and only compares it for equality. */
export type OpaqueId = number | string;

/** `account.tax.repartition.line`. */
export interface RepartitionLineInput {
  readonly id: number;
  /** `factor_percent`; the factor is `factorPercent / 100.0`. */
  readonly factorPercent: number;
  readonly repartitionType: 'base' | 'tax';
  readonly documentType: 'invoice' | 'refund';
  /** `account_id`. Null or absent means no account. */
  readonly accountId?: OpaqueId | null;
  /** `tag_ids`, in the order Odoo reads them (by tag id). */
  readonly tagIds?: readonly OpaqueId[];
  readonly useInTaxClosing?: boolean;
  /** Odoo's default is 1. Lines are ordered by `(sequence, id)` within a type, like `_order`. */
  readonly sequence?: number;
}

export interface TaxInput {
  readonly id: number;
  readonly sequence: number;
  /** Amount as in Odoo's `amount` (10 means 10%; for `fixed` the amount per unit). */
  readonly amount: number;
  readonly amountType: 'percent' | 'division' | 'fixed' | 'code';
  /** `formula` of an `amountType: 'code'` tax (`account_tax_python`). Absent or empty is Odoo's `0.0`. */
  readonly formula?: string | null;
  /**
   * `formula_decoded_info` of a `code` tax, when the caller has it. Absent: computed from `formula` with no
   * field predicate. `pyFormula` is the text that is evaluated, `productFields` and `productUomFields` the fields read.
   */
  readonly formulaDecodedInfo?: FormulaDecodedInfo;
  /** `price_include_override`: forces the mode of this tax. Null or absent means "follow the document or company". */
  readonly priceIncludeOverride?: TaxMode | null;
  /** `company_id.account_price_include`, which feeds the derived `price_include`. Odoo's default is `tax_excluded`. */
  readonly companyPriceInclude?: TaxMode;
  /** `include_base_amount`: the tax amount joins the base of the taxes that follow. */
  readonly includeBaseAmount: boolean;
  /** `tax_group_id`. Only the tax totals summary reads it, and it throws when a taxed line has no group. */
  readonly taxGroup?: TaxGroupInput;
  /** `is_base_affected`: whether earlier `includeBaseAmount` taxes change this tax's base. Odoo's default is true. */
  readonly isBaseAffected?: boolean;
  /**
   * `country_id.code` of the tax: Odoo computes the tax country from the tax group's country,
   * else the company's fiscal country. Read by the US zero-line option; absent there means
   * the option context's fiscal country is used. The AR option requires the effective code
   * on each tax of the source record.
   */
  readonly countryCode?: string | null;
  /** `l10n_us_exempt_parent_tax_id` (l10n_us_account): the US option keeps this tax's zero lines. */
  readonly usExemptParentTaxId?: OpaqueId | null;
  /** `l10n_us_nontaxable_parent_tax_id` (l10n_us_account). */
  readonly usNontaxableParentTaxId?: OpaqueId | null;
  /**
   * `is_withholding_tax` (l10n_account_withholding_tax). Read by the withholding
   * filter and by the AR option's source record; Odoo's default is false.
   */
  readonly isWithholdingTax?: boolean;
  /** `analytic`: the tax line keeps the analytic distribution of the base line. Odoo's default is false. */
  readonly analytic?: boolean;
  /** `tax_exigibility`. `on_payment` is cash basis. Odoo's default is `on_invoice`. */
  readonly taxExigibility?: TaxExigibility;
  /** `cash_basis_transition_account_id`: the account of the tax lines of a cash-basis tax until it is paid. */
  readonly cashBasisTransitionAccountId?: OpaqueId | null;
  /**
   * `invoice_repartition_line_ids` and `refund_repartition_line_ids`. Absent means Odoo's default: a base and
   * a tax line of 100%, per document type, with no account and no tags. `has_negative_factor` is derived
   * from these lines (an invoice tax line with a negative factor), as in Odoo.
   */
  readonly repartitionLines?: readonly RepartitionLineInput[];
}

/**
 * A group of taxes (`amount_type = 'group'`). Computing replaces it by its children; the group's own
 * `includeBaseAmount`, `isBaseAffected` and price-include fields are ignored, as in Odoo.
 * Its `sequence` orders the children relative to the other taxes.
 */
export interface GroupTaxInput {
  readonly id: number;
  readonly sequence: number;
  readonly amountType: 'group';
  readonly children: readonly TaxInput[];
  /** `is_withholding_tax` (l10n_account_withholding_tax); read by the withholding option. */
  readonly isWithholdingTax?: boolean;
}

export interface ComputeAllInput {
  readonly priceUnit: number;
  readonly quantity: number;
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  /** Currency rounding, `res.currency.rounding`. Defaults to 0.01 like `_get_tax_details`. */
  readonly precisionRounding?: number;
  /**
   * Required. `round_per_line` rounds the base and every tax amount of the line; `round_globally` leaves them raw
   * (the document rounding of `computeBaseLinesTaxDetails` does the rest). `compute_all` itself follows the
   * company's method, so the caller passes `company.tax_calculation_rounding_method`.
   */
  readonly roundingMethod: RoundingMethodInput;
  /** Taxes dropped from the computation, like `filter_tax_function`. */
  readonly excludedTaxIds?: readonly number[];
  /** `compute_all`'s `force_price_include` context (true: `total_included`, false: `total_excluded`) and `handle_price_include=False` (`total_excluded`). */
  readonly specialMode?: SpecialMode;
  /** The tax mode of the document (`document_tax_mode`). */
  readonly documentTaxMode?: TaxMode | false | null;
  /** `is_refund`: selects the refund repartition lines and tags. Amounts are not negated. */
  readonly isRefund?: boolean;
  /** `product.account_tag_ids`, added to the base tags and to the tags of every tax line. */
  readonly productTagIds?: readonly OpaqueId[];
  /** `include_caba_tags`: the tags and the own account of cash-basis taxes count as for `on_invoice` taxes. */
  readonly includeCabaTags?: boolean;
  /**
   * `rounding` of the company currency. In `compute_all` it only rounds the company-currency amounts of the
   * repartition lines, which break sort ties. Defaults to `precisionRounding` (the line currency).
   */
  readonly companyPrecisionRounding?: number;
  /**
   * The product of the line as the fields of `code` taxes read it (`value or default`): each entry has the Odoo
   * field type and the stored value, null when the product has none. Absent means no product: fields read as 0.0.
   */
  readonly product?: FormulaFieldMap;
  /** The unit of measure of the line, like `product`. */
  readonly productUom?: FormulaFieldMap;
  /** Milliseconds for the evaluation time limit of `code` taxes. pkg-tax never reads the clock; absent means no time limit. */
  readonly formulaClock?: () => number;
  /**
   * The company tax options of ADR 0012 (see tax-options.ts). The set is
   * validated and applied in catalog order; empty or absent is Odoo core.
   */
  readonly enabledOptions?: Iterable<TaxOptionId>;
  /** `base_line['calculate_withholding_taxes']` for the withholding option. Default false. */
  readonly calculateWithholdingTaxes?: boolean;
}

/** One repartition line of one tax: an entry of `compute_all`'s `taxes`. */
export interface TaxData {
  readonly taxId: number;
  readonly baseAmount: number;
  readonly taxAmount: number;
  /** `taxes[].price_include` of `compute_all`: `_is_price_included(document_tax_mode)`, without the special mode. */
  readonly priceInclude: boolean;
  /** The group this tax came from (`group_per_tax`), or null. A child in two groups reports the last one in sort order. */
  readonly groupTaxId: number | null;
  /** The account of the line, or the transition account of a cash-basis tax (`_get_aml_target_tax_account`). Null when there is none. */
  readonly accountId: OpaqueId | null;
  /** The repartition line id, or null for the default lines of a tax without `repartitionLines`. */
  readonly taxRepartitionLineId: number | null;
  readonly useInTaxClosing: boolean;
  readonly isReverseCharge: boolean;
  /** `tax_exigibility` of the tax. */
  readonly taxExigibility: TaxExigibility;
  /** `tag_ids`: product tags, the line's tags and the base tags of the taxes that include the base amount. */
  readonly tagIds: readonly OpaqueId[];
  /** `tax_ids`: the taxes whose base this tax's amount joins. */
  readonly taxIds: readonly number[];
}

export interface ComputeAllResult {
  readonly totalExcluded: number;
  readonly totalIncluded: number;
  /** `total_void`: the untaxed total plus the amounts of the repartition lines that have no account. */
  readonly totalVoid: number;
  /** `base_tags`: product tags, then the base-line tags of each tax. */
  readonly baseTags: readonly OpaqueId[];
  readonly taxesData: readonly TaxData[];
}
