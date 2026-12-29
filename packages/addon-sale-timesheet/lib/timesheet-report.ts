// Pure ports of the sale_timesheet timesheet analysis report formulas.
// Source: odoo-old/addons/sale_timesheet/report/timesheets_analysis_report.py
// (pinned 67611077d3ee)
//   _table_sql :24-38 (margin and non-billable time)
//   _select    :40-61 (timesheet revenues and billable time)
// The SQL joins and the report view stay with the caller.

export interface TimesheetRevenueInput {
  /** `A.order_id` is set, i.e. the timesheet is linked to a sale order. */
  readonly hasOrder: boolean;
  /** `T.service_type` of the sale line product. */
  readonly serviceType: string | null;
  readonly invoicePolicy: string | null;
  readonly unitAmount: number;
  /** `SOL.price_subtotal`. */
  readonly priceSubtotal: number;
  /** `SOL.product_uom_qty`. */
  readonly productUomQty: number;
  /** `SOL.price_unit`. */
  readonly priceUnit: number;
  /** `sol_product_uom.factor`; 0 is a division error as in SQL. */
  readonly saleLineUomFactor: number;
  /** `a_product_uom.factor`; 0 is a division error as in SQL. */
  readonly timesheetUomFactor: number;
}

/**
 * `timesheet_revenues` (:46-52): no order or a manual/milestone service gives
 * no revenue; an ordered service spreads the untaxed total over the ordered
 * quantity; a delivered one multiplies the time by the unit price. Both are
 * converted from the sale line UoM to the timesheet UoM.
 */
export function computeTimesheetRevenue(input: TimesheetRevenueInput): number {
  if (!input.hasOrder || input.serviceType === 'manual' || input.serviceType === 'milestones') {
    return 0;
  }
  if (input.saleLineUomFactor === 0) {
    throw new Error('float division by zero: sale line UoM factor is zero');
  }
  if (input.timesheetUomFactor === 0) {
    throw new Error('float division by zero: timesheet UoM factor is zero');
  }
  if (input.invoicePolicy === 'order') {
    const pricePerUnit = input.productUomQty === 0 ? 0 : input.priceSubtotal / input.productUomQty;
    return (input.unitAmount * pricePerUnit * input.timesheetUomFactor) / input.saleLineUomFactor;
  }
  return (input.unitAmount * input.priceUnit * input.timesheetUomFactor) / input.saleLineUomFactor;
}

/** `billable_time` (:53): a timesheet linked to an order counts as billable. */
export function computeBillableTime(values: {
  readonly hasOrder: boolean;
  readonly unitAmount: number;
}): number {
  return values.hasOrder ? values.unitAmount : 0;
}

/** `non_billable_time` (:32): the time not linked to an order. */
export function computeNonBillableTime(values: {
  readonly unitAmount: number;
  readonly billableTime: number;
}): number {
  return values.unitAmount - values.billableTime;
}

/** `margin` (:30): revenues plus the (negative) cost amount. */
export function computeTimesheetMargin(values: {
  readonly timesheetRevenues: number;
  readonly amount: number;
}): number {
  return values.timesheetRevenues + values.amount;
}
