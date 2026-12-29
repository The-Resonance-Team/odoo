// Pure ports of the Odoo 20 pos_sale_stock extension of sale.report.
// Source: odoo-old/addons/pos_sale_stock/report/sale_report.py (pinned
// 67611077d3ee). The SQL assembly and the report query stay in the caller;
// these functions decide the values that are selected and grouped.

// ---------------------------------------------------------------------------
// _select_pos_dict (sale_report.py:8-16)
// ---------------------------------------------------------------------------

/**
 * _case_value_or_one (sale.report, used at sale_report.py:9): a missing value
 * is one in the SQL case.
 */
export function computeCaseValueOrOne(value: number | null): number {
  return value ?? 1;
}

export interface UntaxedDeliveredAmountInput {
  /** Whether order.account_move is set. */
  readonly hasAccountMove: boolean;
  /** SUM(price_unit * qty_delivered) over the grouped rows. */
  readonly summedAmount: number;
  /** MIN(order currency rate) after computeCaseValueOrOne. */
  readonly minOrderRate: number;
  /** table.consolidation_rate. */
  readonly consolidationRate: number;
}

/**
 * _select_pos_dict, untaxed_delivered_amount (sale_report.py:11-14): without
 * an account move the amount is zero, otherwise the summed price times the
 * delivered quantity, divided by the minimum order rate and multiplied by the
 * consolidation rate. The SQL aggregate itself is the caller's.
 */
export function computeUntaxedDeliveredAmount(input: UntaxedDeliveredAmountInput): number {
  if (!input.hasAccountMove) return 0;
  if (input.minOrderRate === 0) {
    throw new Error('sale.report untaxed delivered amount divides by a zero order rate');
  }
  return (input.summedAmount / input.minOrderRate) * input.consolidationRate;
}

// ---------------------------------------------------------------------------
// _groupby_pos_list (sale_report.py:18-19)
// ---------------------------------------------------------------------------

/**
 * _groupby_pos_list (sale_report.py:18-19): the PoS picking type id is
 * appended to the grouped columns, which is also what selects the warehouse of
 * the PoS session configuration in the report.
 */
export function appendPosReportGroupby(
  groupbyIds: readonly bigint[],
  pickingTypeId: bigint,
): bigint[] {
  return [...groupbyIds, pickingTypeId];
}
