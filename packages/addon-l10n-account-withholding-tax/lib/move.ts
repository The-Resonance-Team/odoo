/**
 * Pure behavior of the `account.move` extension (models/account_move.py):
 * the withholding totals and residuals, the product base line adjustment and
 * the payments widget flag.
 */

import { roundCurrency } from '@odoo/pkg-currency';
import { computeBaseLinesTaxDetails } from '@odoo/pkg-tax';

import type { BaseLineInput, CompanyInput, GroupTaxInput, TaxInput } from '@odoo/pkg-tax';

const flattenTaxes = (taxes: readonly (TaxInput | GroupTaxInput)[]): TaxInput[] =>
  taxes.flatMap((tax) => (tax.amountType === 'group' ? flattenTaxes(tax.children) : [tax]));

/** Input of `computeWithholdingTotalAmount`. */
export interface WithholdingMoveValues {
  /** `move.is_invoice(include_receipts=True)`; only invoices carry withholdings. */
  readonly isInvoice: boolean;
  /** `move.currency_id.rounding`. */
  readonly currencyRounding: number;
  readonly company: CompanyInput;
  /** The invoice lines as pkg-tax base lines (see `prepareProductBaseLine` in addon-account). */
  readonly lines: readonly BaseLineInput[];
}

/**
 * `_compute_withholding_total_amount` (models/account_move.py:37-66): for each
 * invoice line carrying a withholding tax (directly or through a tax group),
 * the tax is computed with the withholding included and the withholding tax
 * amounts are summed, then negated and rounded at the move currency. A line
 * without any withholding tax is skipped; a move that is not an invoice has
 * zero.
 */
export function computeWithholdingTotalAmount(values: WithholdingMoveValues): number {
  let total = 0.0;
  if (values.isInvoice) {
    for (const line of values.lines) {
      if (line.taxes.length === 0) continue;
      if (!flattenTaxes(line.taxes).some((tax) => tax.isWithholdingTax === true)) continue;
      const [computed] = computeBaseLinesTaxDetails(
        [{ ...line, calculateWithholdingTaxes: true }],
        values.company,
        {
          enabledOptions: ['withholding-taxes-excluded-from-totals'],
          optionContext: { calculateWithholdingTaxes: true },
        },
      );
      for (const taxData of computed?.taxDetails.taxesData ?? []) {
        if (taxData.tax.isWithholdingTax === true) total += taxData.taxAmountCurrency;
      }
    }
  }
  return roundCurrency(-total, values.currencyRounding);
}

/** One group of matched partials, per counterpart move (models/account_move.py:79-84). */
export interface WithholdingPartialGroup {
  /** `counterpart_move.date`, read by the conversion. */
  readonly counterpartMoveDate: string;
  readonly partials: readonly {
    /** `partial[amount_fname]`: the settled amount in the invoice currency. */
    readonly amountCurrency: number;
    /** `partial[counterpart_line_fname].amount_currency`. */
    readonly counterpartAmountCurrency: number;
  }[];
  /** The counterpart move's withholding tax lines (`tax_line_id.is_withholding_tax`). */
  readonly counterpartWithholdingLines: readonly {
    readonly currencyId: number;
    readonly amountCurrency: number;
  }[];
}

/** Input of `computeDeductedWithholdingAmount`. */
export interface DeductedWithholdingValues {
  /**
   * The invoice's `payment_term` lines. The caller picks the `matched_debit_ids`
   * or `matched_credit_ids` side and supplies their grouped values, as Odoo
   * chooses by `line.debit`.
   */
  readonly lines: readonly { readonly partialGroups: readonly WithholdingPartialGroup[] }[];
  /** `move.currency_id.id`, the target of every conversion. */
  readonly toCurrencyId: number;
  /**
   * `res.currency._convert(from_amount, to_currency, company, date, round=False)`,
   * rounded by the caller if needed.
   */
  readonly convert: (
    amount: number,
    fromCurrencyId: number,
    toCurrencyId: number,
    date: string,
  ) => number;
}

/**
 * `_compute_deducted_withholding_amount` (models/account_move.py:68-95): the
 * withholding already settled by reconciliations. Each counterpart move's
 * settled ratio is the sum of its partial amounts over the counterpart
 * amounts (a zero counterpart amount is skipped); the counterpart's
 * withholding tax lines are then converted back at that ratio, without
 * rounding per line, and summed.
 */
export function computeDeductedWithholdingAmount(values: DeductedWithholdingValues): number {
  let deducted = 0.0;
  for (const line of values.lines) {
    for (const group of line.partialGroups) {
      let ratio = 0.0;
      for (const partial of group.partials) {
        if (!partial.counterpartAmountCurrency) continue;
        ratio += partial.amountCurrency / partial.counterpartAmountCurrency;
      }
      for (const withholdingLine of group.counterpartWithholdingLines) {
        deducted += values.convert(
          -withholdingLine.amountCurrency * ratio,
          withholdingLine.currencyId,
          values.toCurrencyId,
          group.counterpartMoveDate,
        );
      }
    }
  }
  return deducted;
}

/**
 * `_compute_residual_withholding_amount`
 * (models/account_move.py:97-103), also the SQL expression of :102-103: the
 * total withheld minus what was already deducted.
 */
export function computeResidualWithholdingAmount(
  withholdingTotalAmountCurrency: number,
  withholdingDeductedAmountCurrency: number,
): number {
  return withholdingTotalAmountCurrency - withholdingDeductedAmountCurrency;
}

/**
 * `_compute_withholding_net_residual_amount`
 * (models/account_move.py:105-111): the net due amount removes a positive
 * withholding residual from the amount residual; otherwise it is the amount
 * residual itself.
 */
export function computeWithholdingNetResidualAmount(
  amountResidual: number,
  withholdingResidualAmountCurrency: number,
): number {
  return withholdingResidualAmountCurrency > 0
    ? amountResidual - withholdingResidualAmountCurrency
    : amountResidual;
}

/** Input of `prepareProductBaseLineWithholding`. */
export interface ProductBaseLineWithholdingValues {
  /** `move.origin_payment_id` is set. */
  readonly hasOriginPayment: boolean;
  /** `product_line.tax_ids.filtered('is_withholding_tax')`; empty means none. */
  readonly withholdingTaxIds: readonly number[];
  /** The first move line whose `tax_line_id` is one of those taxes, if any. */
  readonly withholdingTaxLine: { readonly name: string | null } | null;
}

/** The two keys `_prepare_product_base_line_for_taxes_computation` changes. */
export interface ProductBaseLineWithholdingResult {
  readonly calculateWithholdingTaxes: boolean;
  readonly manualTaxLineName?: string;
}

/**
 * `_prepare_product_base_line_for_taxes_computation`
 * (models/account_move.py:113-121): a payment's invoice line keeps its
 * withholding taxes in the computation and reuses the withholding tax line's
 * name when it has one.
 */
export function prepareProductBaseLineWithholding(
  values: ProductBaseLineWithholdingValues,
): ProductBaseLineWithholdingResult {
  if (!values.hasOriginPayment || values.withholdingTaxIds.length === 0) {
    return { calculateWithholdingTaxes: false };
  }
  const name = values.withholdingTaxLine?.name;
  return {
    calculateWithholdingTaxes: true,
    ...(name ? { manualTaxLineName: name } : {}),
  };
}

/**
 * `_prepare_payments_widget_reconciled_info`
 * (models/account_move.py:123-126): a reconciliation row is flagged when its
 * move is a withholding entry.
 */
export function reconciledInfoIsWithhold(isWithholdEntry: boolean): boolean {
  return isWithholdEntry;
}
