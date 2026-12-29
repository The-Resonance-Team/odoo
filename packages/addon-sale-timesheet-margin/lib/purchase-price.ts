// Pure port of Odoo 20 sale_timesheet_margin's sale.order.line
// _compute_purchase_price override
// (odoo-old/addons/sale_timesheet_margin/models/sale_order_line.py:9-43).
// Recordsets, the account.analytic.line _read_group search and the
// purchase_price write stay with the caller. The sale_margin base compute
// that the override calls through super(...) is a caller concern and a gap
// in docs/diff/sale_timesheet_margin.md.

import { computeQuantity } from '@odoo/addon-uom';

import { convertToSolCurrency } from './sol-currency';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import type { SolCurrencyConversionFields } from './sol-currency';

/** @api.depends(...) (:9). */
export const PURCHASE_PRICE_COMPUTE_DEPENDS = [
  'analytic_line_ids.amount',
  'qty_delivered_method',
] as const;

/** The service policies excluded from the super recompute (:16). */
export const NON_TIMESHEET_SERVICE_POLICIES = [
  'ordered_prepaid',
  'delivered_manual',
  'delivered_milestones',
] as const;

/** The qty_delivered_method value that selects the timesheet recompute (:20). */
export const TIMESHEET_QTY_DELIVERED_METHOD = 'timesheet';

export interface PurchasePriceLine {
  readonly id: bigint;
  /** sale.order.line.is_expense. */
  readonly isExpense: boolean;
  /** sale.order.line.is_service. */
  readonly isService: boolean;
  /** product_id.service_policy. */
  readonly servicePolicy: string | null;
  /** sale.order.line.state. */
  readonly state: string;
  /** The line's current purchase_price. */
  readonly purchasePrice: number;
  /** sale.order.line.qty_delivered_method. */
  readonly qtyDeliveredMethod: string;
  /** product_id.standard_price. */
  readonly standardPrice: number;
}

/**
 * service_non_timesheet_sols (:14-18): a sold service line (not an expense)
 * whose policy is ordered_prepaid, delivered_manual or delivered_milestones,
 * with a non-zero purchase price, is filtered out of the super recompute so a
 * timesheet cost does not overwrite it.
 */
export function isServiceNonTimesheetLine(line: PurchasePriceLine): boolean {
  return (
    !line.isExpense &&
    line.isService &&
    line.servicePolicy !== null &&
    (NON_TIMESHEET_SERVICE_POLICIES as readonly string[]).includes(line.servicePolicy) &&
    line.state === 'sale' &&
    line.purchasePrice !== 0
  );
}

/**
 * timesheet_sols (:19-21): a line delivered by timesheets whose product has
 * no standard cost is recomputed from its analytic lines.
 */
export function isTimesheetPurchasePriceLine(line: PurchasePriceLine): boolean {
  return line.qtyDeliveredMethod === TIMESHEET_QTY_DELIVERED_METHOD && line.standardPrice === 0;
}

export interface PurchasePricePartition {
  readonly timesheetLines: readonly PurchasePriceLine[];
  readonly serviceNonTimesheetLines: readonly PurchasePriceLine[];
  /** Lines left for super(...)._compute_purchase_price() (:22). */
  readonly superLines: readonly PurchasePriceLine[];
}

/**
 * The filtered recordsets and the recordset subtraction
 * self - timesheet_sols - service_non_timesheet_sols (:14-22), preserving
 * input order. A line matching both filters is in both sets and excluded
 * from superLines.
 */
export function partitionPurchasePriceLines(
  lines: readonly PurchasePriceLine[],
): PurchasePricePartition {
  const timesheetLines: PurchasePriceLine[] = [];
  const serviceNonTimesheetLines: PurchasePriceLine[] = [];
  const superLines: PurchasePriceLine[] = [];
  for (const line of lines) {
    const timesheet = isTimesheetPurchasePriceLine(line);
    const serviceNonTimesheet = isServiceNonTimesheetLine(line);
    if (timesheet) timesheetLines.push(line);
    if (serviceNonTimesheet) serviceNonTimesheetLines.push(line);
    if (!timesheet && !serviceNonTimesheet) superLines.push(line);
  }
  return { timesheetLines, serviceNonTimesheetLines, superLines };
}

/** One account.analytic.line _read_group row grouped by so_line (:24-27). */
export interface TimesheetGroup {
  /** so_line.id. */
  readonly lineId: bigint;
  /** amount:sum. */
  readonly amountSum: number;
  /** unit_amount:sum. */
  readonly unitAmountSum: number;
}

/**
 * mapped_sol_timesheet_amount (:28-31): -amount_sum / unit_amount_sum, or
 * 0.0 when the unit amount sum is falsy. Later duplicate keys overwrite
 * earlier ones, like the Python dictionary comprehension.
 */
export function computeTimesheetCostByLine(
  groups: readonly TimesheetGroup[],
): ReadonlyMap<bigint, number> {
  const result = new Map<bigint, number>();
  for (const group of groups) {
    result.set(group.lineId, group.unitAmountSum ? -group.amountSum / group.unitAmountSum : 0.0);
  }
  return result;
}

export interface TimesheetPurchasePriceInput {
  readonly lineId: bigint;
  /** mapped_sol_timesheet_amount. */
  readonly costByLine: ReadonlyMap<bigint, number>;
  /** product_id.standard_price, the fallback when the line has no group. */
  readonly standardPrice: number;
  /** line.product_uom_id; falls back to productUom when null. */
  readonly lineUom: UnitOfMeasure | null;
  /** line.product_id.uom_id. */
  readonly productUom: UnitOfMeasure | null;
  /** line.company_id.project_time_mode_id. */
  readonly projectTimeModeUom: UnitOfMeasure | null;
  /** 'Product Unit' decimal precision, resolved by the caller. */
  readonly uomPrecisionDigits: number;
  /** _convert_to_sol_currency inputs; its amount is the converted product_cost. */
  readonly solCurrency: SolCurrencyConversionFields;
}

/**
 * The timesheet loop body (:32-43): take the analytic cost for the line or
 * fall back to the product standard price, convert it from the line UoM (or
 * the product UoM) to the company project time mode when they differ, then
 * convert it to the sale order line currency.
 */
export function computeTimesheetPurchasePrice(input: TimesheetPurchasePriceInput): number {
  const productCost = input.costByLine.get(input.lineId) ?? input.standardPrice;
  const productUom = input.lineUom ?? input.productUom;
  let cost = productCost;
  if (productUom?.id !== input.projectTimeModeUom?.id) {
    cost = computeQuantity(productUom, cost, input.projectTimeModeUom, {
      digits: input.uomPrecisionDigits,
    });
  }
  return convertToSolCurrency({ amount: cost, ...input.solCurrency });
}
