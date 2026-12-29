// Pure port of pos_sale_margin.sale_report._fill_pos_fields
// (odoo-old/addons/pos_sale_margin/report/sale_report.py:9-16, pinned
// 67611077d3ee). The SQL query and the super field selection stay in the
// caller; this computes the margin value for one grouped POS report row.

/**
 * `_case_value_or_one` (sale/report/sale_report.py:206-207), mirrored by
 * addon-pos-sale: SQL `CASE COALESCE(value, 0) WHEN 0 THEN 1.0 ELSE value END`.
 * Null and zero become one; every other number is kept.
 */
function caseValueOrOne(value: number | null | undefined): number {
  return value == null || value === 0 ? 1 : value;
}

/** One pos.order.line contributing to a grouped POS report row margin. */
export interface PosMarginLine {
  readonly priceSubtotal: number;
  /** `total_cost` on the POS line; missing values are treated as zero. */
  readonly totalCost?: number | null;
}

export interface PosMarginInput {
  readonly lines: readonly PosMarginLine[];
  /** The POS order `currency_rate`; null/undefined/zero means rate 1. */
  readonly currencyRate?: number | null;
}

/**
 * The margin aggregate of `_fill_pos_fields` (:12-14) for one grouped row:
 * `SUM(l.price_subtotal - COALESCE(l.total_cost, 0) / CASE COALESCE(pos.currency_rate, 0)
 * WHEN 0 THEN 1.0 ELSE pos.currency_rate END)`.
 */
export function computePosReportMargin(input: PosMarginInput): number {
  const rate = caseValueOrOne(input.currencyRate);
  return input.lines.reduce(
    (total, line) => total + line.priceSubtotal - (line.totalCost ?? 0) / rate,
    0,
  );
}

/**
 * `_fill_pos_fields` (:10-16): `NULL AS margin` when margin is not
 * requested, otherwise the computed margin aggregate.
 */
export function selectPosMarginValue(
  input: PosMarginInput & { readonly marginRequested: boolean },
): number | null {
  if (!input.marginRequested) return null;
  return computePosReportMargin(input);
}
