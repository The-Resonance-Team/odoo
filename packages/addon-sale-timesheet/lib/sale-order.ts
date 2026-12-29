// Pure ports of the sale_timesheet sale order computes.
// Source: odoo-old/addons/sale_timesheet/models/sale_order.py
// (pinned 67611077d3ee)
//   _compute_timesheet_count          :18-30
//   _compute_timesheet_total_duration :32-46
//   _compute_field_value              :48-68
//   _compute_show_hours_recorded_button :70-73
//   _get_order_with_valid_service_product :81-91
//   _get_prepaid_service_lines_to_upsell :93-110
//   action_view_timesheet (default line) :112-119
//   _reset_has_displayed_warning_upsell_order_lines :146-150
// The ORM, read groups, activities and actions stay with the caller.

import { computeQuantity, floatCompare, type UnitOfMeasure } from '@odoo/addon-uom';

import { pythonRound } from './numeric';

/** `_compute_timesheet_count` (:18-30): the number of timesheets per order. */
export function computeTimesheetCounts(
  timesheetOrderIds: readonly bigint[],
): ReadonlyMap<bigint, number> {
  const counts = new Map<bigint, number>();
  for (const orderId of timesheetOrderIds) {
    counts.set(orderId, (counts.get(orderId) ?? 0) + 1);
  }
  return counts;
}

/**
 * `_compute_timesheet_total_duration` (:32-46): the timesheet sum converted to
 * the timesheet encoding UoM (HALF-UP at Product Unit precision) and rounded
 * to the unit with Python's round.
 */
export function computeTimesheetTotalDuration(values: {
  readonly unitAmountSum: number;
  readonly projectTimeUom: UnitOfMeasure;
  readonly encodeUom: UnitOfMeasure;
  readonly digits: number;
}): number {
  const totalTime = computeQuantity(values.projectTimeUom, values.unitAmountSum, values.encodeUom, {
    digits: values.digits,
    roundingMethod: 'HALF-UP',
  });
  return pythonRound(totalTime);
}

/** `_compute_field_value` (:48-68): only the invoice status, unless skipped. */
export function shouldComputeUpsellOnInvoiceStatus(values: {
  readonly fieldName: string;
  readonly mailActivityAutomationSkip: boolean;
}): boolean {
  return values.fieldName === 'invoice_status' && !values.mailActivityAutomationSkip;
}

/** The order filter of `_compute_field_value` (:55-60). */
export function selectUpsellableOrders<
  T extends {
    readonly id: bigint | null;
    readonly state: string;
    readonly salespersonId: bigint | null;
    readonly partnerUserId: bigint | null;
  },
>(orders: readonly T[]): T[] {
  return orders.filter(
    (order) =>
      order.state === 'sale' &&
      order.id !== null &&
      (order.salespersonId !== null || order.partnerUserId !== null),
  );
}

/**
 * The inner loop of `_compute_field_value` (:61-67): an order with prepaid
 * lines to upsell gets one activity and its lines are flagged as displayed.
 */
export function planUpsellActivity(upsellableLineIds: readonly bigint[]): {
  readonly createActivity: boolean;
  readonly markDisplayedLineIds: readonly bigint[];
} {
  return {
    createActivity: upsellableLineIds.length > 0,
    markDisplayedLineIds: upsellableLineIds,
  };
}

/** `_compute_show_hours_recorded_button` (:70-73). */
export function computeShowHoursRecordedButton(values: {
  readonly timesheetCount: number;
  readonly projectCount: number;
  readonly orderId: bigint | null;
  readonly validServiceProductOrderIds: readonly bigint[];
}): boolean {
  return (
    values.timesheetCount > 0 ||
    (values.projectCount > 0 &&
      values.orderId !== null &&
      values.validServiceProductOrderIds.includes(values.orderId))
  );
}

export interface ServiceOrderLineRef {
  readonly orderId: bigint | null;
  /** `sale.order.line._domain_sale_line_service()` matches this line. */
  readonly isServiceLine: boolean;
  readonly serviceType: string | null;
  readonly invoicePolicy: string | null;
}

/**
 * `_get_order_with_valid_service_product` (:81-91): the orders carrying a
 * service line that is not milestone/manual, or not invoiced on delivery.
 */
export function getOrderWithValidServiceProduct(lines: readonly ServiceOrderLineRef[]): bigint[] {
  const orderIds: bigint[] = [];
  for (const line of lines) {
    if (!line.isServiceLine || line.orderId === null) continue;
    const valid =
      (line.serviceType !== 'milestones' && line.serviceType !== 'manual') ||
      line.invoicePolicy !== 'delivery';
    if (valid && !orderIds.includes(line.orderId)) orderIds.push(line.orderId);
  }
  return orderIds;
}

export interface PrepaidLineRef {
  readonly id: bigint;
  readonly isService: boolean;
  readonly invoiceStatus: string;
  readonly hasDisplayedWarningUpsell: boolean;
  readonly servicePolicy: string | null;
  readonly qtyDelivered: number;
  readonly productUomQty: number;
  readonly serviceUpsellThreshold: number | null;
}

/**
 * `_get_prepaid_service_lines_to_upsell` (:93-110): prepaid service lines not
 * yet invoiced, whose delivered quantity exceeds the ordered quantity times
 * the upsell threshold (default 1.0), at the Product Unit precision.
 */
export function getPrepaidServiceLinesToUpsell(values: {
  readonly lines: readonly PrepaidLineRef[];
  readonly precision: number;
}): PrepaidLineRef[] {
  return values.lines.filter(
    (line) =>
      line.isService &&
      line.invoiceStatus !== 'invoiced' &&
      !line.hasDisplayedWarningUpsell &&
      line.servicePolicy === 'ordered_prepaid' &&
      floatCompare(line.qtyDelivered, line.productUomQty * (line.serviceUpsellThreshold || 1.0), {
        precisionDigits: values.precision,
      }) > 0,
  );
}

/**
 * `action_view_timesheet` (:112-119): the default sale line is the first
 * service line with a prepaid or delivered-timesheet policy.
 */
export function selectDefaultSaleLine(
  lines: readonly {
    readonly id: bigint;
    readonly isService: boolean;
    readonly servicePolicy: string | null;
  }[],
): bigint | null {
  const line = lines.find(
    (candidate) =>
      candidate.isService &&
      (candidate.servicePolicy === 'ordered_prepaid' ||
        candidate.servicePolicy === 'delivered_timesheet'),
  );
  return line?.id ?? null;
}

/**
 * `_reset_has_displayed_warning_upsell_order_lines` (:146-150): clear the flag
 * when the delivered quantity caught up with the ordered one.
 */
export function shouldResetUpsellWarning(values: {
  readonly hasDisplayedWarningUpsell: boolean;
  readonly hasProductUom: boolean;
  readonly qtyDelivered: number;
  readonly productUomQty: number;
  readonly precision: number;
}): boolean {
  return (
    values.hasDisplayedWarningUpsell &&
    values.hasProductUom &&
    floatCompare(values.qtyDelivered, values.productUomQty, {
      precisionDigits: values.precision,
    }) === 0
  );
}
