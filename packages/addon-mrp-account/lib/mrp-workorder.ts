// Pure ports of Odoo 20 mrp.workorder analytic entries in mrp_account.
// Source: odoo-old/addons/mrp_account/models/mrp_workorder.py:28-58.
// The analytic distribution itself is stock_account's
// _perform_analytic_distribution, not ported here: the caller supplies the
// resulting account columns. Creates, writes and unlinks stay in the caller.

import type { AnalyticDistribution } from '@odoo/addon-analytic/distribution';

export interface AnalyticEntry {
  /** wo.duration / 60. */
  readonly hours: number;
  /** -hours * workcenter.costs_hour. */
  readonly value: number;
}

/**
 * _create_or_update_analytic_entry (mrp_workorder.py:45-51): the analytic
 * amount is the negative of the hours spent times the workcenter hourly cost.
 */
export function computeAnalyticEntry(durationMinutes: number, costsHour: number): AnalyticEntry {
  const hours = durationMinutes / 60;
  return { hours, value: -hours * costsHour };
}

export interface AnalyticLineValuesInput {
  /** self.display_name. */
  readonly displayName: string;
  readonly amount: number;
  readonly unitAmount: number;
  /** The columns returned by _perform_analytic_distribution: column -> account id. */
  readonly accountColumns: Readonly<Record<string, bigint>>;
  readonly productId: bigint;
  /** env.ref('uom.product_uom_hour').id. */
  readonly productUomId: bigint;
  readonly companyId: bigint;
  /** production_id.name. */
  readonly productionName: string;
  readonly productionState: string;
  readonly productionDateFinished: Date | null;
  /** fields.Date.context_today(production, timestamp=date_finished), caller-resolved. */
  readonly analyticDate: string | null;
}

export interface AnalyticLineValues {
  readonly name: string;
  readonly amount: number;
  readonly unitAmount: number;
  readonly accountColumns: Readonly<Record<string, bigint>>;
  readonly productId: bigint;
  readonly productUomId: bigint;
  readonly companyId: bigint;
  readonly ref: string;
  readonly category: 'manufacturing_order';
  readonly date?: string;
}

/**
 * _prepare_analytic_line_values (mrp_workorder.py:28-43). The "[WC] %s" label
 * is produced without translation. Odoo sets the date only when the
 * production is done and has a finish date; the caller resolves context_today
 * in the production timezone.
 */
export function buildAnalyticLineValues(input: AnalyticLineValuesInput): AnalyticLineValues {
  const values: AnalyticLineValues = {
    name: `[WC] ${input.displayName}`,
    amount: input.amount,
    unitAmount: input.unitAmount,
    accountColumns: input.accountColumns,
    productId: input.productId,
    productUomId: input.productUomId,
    companyId: input.companyId,
    ref: input.productionName,
    category: 'manufacturing_order',
  };
  if (input.productionState === 'done' && input.productionDateFinished !== null) {
    return input.analyticDate === null ? values : { ...values, date: input.analyticDate };
  }
  return values;
}

/**
 * _create_or_update_analytic_entry_for_record (mrp_workorder.py:53-58): an
 * analytic distribution or existing workcenter lines trigger the
 * redistribution.
 */
export function shouldRedistributeAnalyticLines(
  analyticDistribution: AnalyticDistribution | null | undefined,
  existingLineIds: readonly bigint[],
): boolean {
  return Object.keys(analyticDistribution ?? {}).length > 0 || existingLineIds.length > 0;
}
