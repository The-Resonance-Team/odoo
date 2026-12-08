// Inputs and results of the document-level tax details (`_add_tax_details_in_base_line`,
// `_round_base_lines_tax_details`). Pure data: the caller supplies the rate and the currencies.

import type { RepartitionLine } from './repartition-lines';
import type {
  GroupTaxInput,
  OpaqueId,
  RoundingMethodInput,
  SpecialMode,
  TaxInput,
  TaxMode,
} from './types';

/** `analytic_distribution`: the percentage of each analytic account, keyed by the caller's account ids. */
export type AnalyticDistribution = Readonly<Record<string, number>>;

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
  /**
   * The source `record` and its own `tax_ids`, when supplied by the caller.
   * The AR option reads these rather than the potentially overridden base-line taxes.
   * Each tax must carry its effective country code and withholding flag.
   */
  readonly record?: {
    readonly model: string;
    readonly taxes: readonly {
      readonly countryCode: string | null;
      readonly isWithholdingTax: boolean;
    }[];
  };
  /**
   * `base_line['calculate_withholding_taxes']`: the withholding tax option
   * keeps withholding taxes when it is true. Default false.
   */
  readonly calculateWithholdingTaxes?: boolean;
  /** `special_type`: only `cash_rounding` is read (by the tax totals summary). Absent means false. */
  readonly specialType?: 'cash_rounding' | false;
  /** `partner_id`, `account_id`: opaque ids, only compared for equality. Null or absent means none. */
  readonly partnerId?: OpaqueId | null;
  readonly accountId?: OpaqueId | null;
  /** `analytic_distribution`. Null or absent means none. */
  readonly analyticDistribution?: AnalyticDistribution | null;
  /** `product_id.account_tag_ids`: added to the tags of the base line and of every tax line. */
  readonly productTagIds?: readonly OpaqueId[];
}

/** `_prepare_base_line_grouping_key` (account_tax.py:2341). `key` encodes every other field. */
export interface BaseLineGroupingKey {
  readonly key: string;
  readonly partnerId: OpaqueId | null;
  readonly currencyId: number;
  readonly analyticDistribution: AnalyticDistribution | null;
  readonly accountId: OpaqueId | null;
  readonly taxIds: readonly number[];
}

/** `_prepare_base_line_tax_repartition_grouping_key` (account_tax.py:2359). */
export interface TaxRepGroupingKey extends BaseLineGroupingKey {
  readonly taxRepartitionLineId: number | null;
  readonly groupTaxId: number | null;
  readonly taxTagIds: readonly OpaqueId[];
  /**
   * `__keep_zero_line`: false by default; the US and AR tax options set it
   * true so a zero-amount tax line is kept by addon-account's tax-lines builder.
   */
  readonly keepZeroLine: boolean;
}

/** One element of `tax_data['tax_reps_data']`. */
export interface BaseLineTaxRepData {
  readonly rep: RepartitionLine;
  readonly taxAmountCurrency: number;
  readonly taxAmount: number;
  /** The account of the line: its own (or the cash-basis transition account), else the account of the base line. */
  readonly account: OpaqueId | null;
  /** The taxes to set on the tax line when the tax affects the base of the next ones. */
  readonly taxes: readonly TaxInput[];
  readonly taxTags: readonly OpaqueId[];
  readonly groupingKey: TaxRepGroupingKey;
}

export interface BaseLineTaxData {
  readonly tax: TaxInput;
  /** The taxes whose base this tax's amount joins (`include_base_amount`). */
  readonly taxes: readonly TaxInput[];
  readonly groupTaxId: number | null;
  readonly batch: readonly TaxInput[];
  readonly priceInclude: boolean;
  readonly originalPriceInclude: boolean;
  readonly isReverseCharge: boolean;
  readonly rawTaxAmountCurrency: number;
  readonly rawTaxAmount: number;
  readonly rawBaseAmountCurrency: number;
  readonly rawBaseAmount: number;
  readonly taxAmountCurrency: number;
  readonly taxAmount: number;
  readonly baseAmountCurrency: number;
  readonly baseAmount: number;
  /** Set by `addAccountingDataInBaseLinesTaxDetails`. */
  readonly taxRepsData?: readonly BaseLineTaxRepData[];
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
  /** `tax_tag_ids`: set by `addAccountingDataInBaseLinesTaxDetails`. */
  readonly taxTagIds?: readonly OpaqueId[];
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

/** `account.cash.rounding`: `rounding_method` and `strategy` as stored by Odoo. */
export interface CashRoundingInput {
  readonly rounding: number;
  readonly strategy: 'add_invoice_line' | 'biggest_tax';
  readonly roundingMethod: 'UP' | 'DOWN' | 'HALF-UP';
}

export interface TaxTotalsTaxGroup {
  readonly id: number;
  readonly groupName: string;
  readonly groupLabel: string | null;
  readonly involvedTaxIds: readonly number[];
  taxAmountCurrency: number;
  taxAmount: number;
  readonly baseAmountCurrency: number;
  readonly baseAmount: number;
  /** Null is Odoo's False: a group of fixed taxes only has no base to display. */
  readonly displayBaseAmountCurrency: number | null;
  readonly displayBaseAmount: number | null;
}

export interface TaxTotalsSubtotal {
  readonly name: string;
  baseAmountCurrency: number;
  baseAmount: number;
  taxAmountCurrency: number;
  taxAmount: number;
  readonly taxGroups: TaxTotalsTaxGroup[];
}

/** `_get_tax_totals_summary`'s result. The `cashRounding*` and `hasBiggestTaxCashRounding` keys are absent unless Odoo sets them. */
export interface TaxTotalsSummary {
  readonly currencyId: number;
  readonly currencyPd: number;
  readonly companyCurrencyId: number;
  readonly companyCurrencyPd: number;
  hasTaxGroups: boolean;
  sameTaxBase: boolean;
  readonly subtotals: TaxTotalsSubtotal[];
  baseAmountCurrency: number;
  baseAmount: number;
  taxAmountCurrency: number;
  taxAmount: number;
  totalAmountCurrency: number;
  totalAmount: number;
  cashRoundingBaseAmountCurrency?: number;
  cashRoundingBaseAmount?: number;
  hasBiggestTaxCashRounding?: true;
}
