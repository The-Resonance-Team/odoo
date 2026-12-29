// Pure ports of the sale_timesheet sale order line computes.
// Source: odoo-old/addons/sale_timesheet/models/sale_order_line.py
// (pinned 67611077d3ee)
//   _compute_display_name        :16-44
//   _compute_remaining_hours_available :46-52
//   _compute_remaining_hours     :54-65
//   _convert_qty_company_hours   :131-144
//   _timesheet_create_project    :146-191
//   _recompute_qty_to_invoice    :199-245
//   _get_product_service_policy  :247-249
//   _is_line_reinvoicable        :251-260
// The ORM, searches and writes stay with the caller.

import { computeQuantity } from '@odoo/addon-uom';

import { and, or, type Domain } from './domain';
import { formatPortalHours } from './numeric';
import { sharesUomReference, type TimesheetUom } from './uom';

/** `_compute_remaining_hours_available` (:46-52). */
export function computeRemainingHoursAvailable(values: {
  readonly servicePolicy: string | null;
  readonly productUom: TimesheetUom | null;
  readonly hourUom: TimesheetUom;
}): boolean {
  const isOrderedPrepaid = values.servicePolicy === 'ordered_prepaid';
  const isTimeProduct =
    values.productUom !== null && sharesUomReference(values.productUom, values.hourUom);
  return isOrderedPrepaid && isTimeProduct;
}

/**
 * `_compute_remaining_hours` (:54-65): the unconsumed ordered quantity in
 * hours, converted without rounding. Odoo's Float field turns None into 0.
 */
export function computeRemainingHours(values: {
  readonly remainingHoursAvailable: boolean;
  readonly productUomQty: number;
  readonly qtyDelivered: number;
  readonly productUom: TimesheetUom | null;
  readonly hourUom: TimesheetUom;
}): number {
  if (!values.remainingHoursAvailable) return 0;
  const qtyLeft = values.productUomQty - values.qtyDelivered;
  return computeQuantity(values.productUom, qtyLeft, values.hourUom, { round: false });
}

export interface SaleLineDisplayNameInput {
  readonly displayName: string;
  readonly remainingHoursAvailable: boolean;
  /** `any(line.remaining_hours_available for line in recordset)`. */
  readonly anyRemainingHoursAvailable: boolean;
  readonly withRemainingHoursContext: boolean;
  readonly skipRemainingHoursContext: boolean;
  readonly formattedDisplayNameContext: boolean;
  readonly encodingUom: 'hour' | 'day' | 'other';
  readonly remainingHours: number;
  /** `company.project_time_mode_id`; read for the day encoding. */
  readonly projectTimeUom?: TimesheetUom;
  /** `company.timesheet_encode_uom_id`; read for the day encoding. */
  readonly encodingUomRef?: TimesheetUom;
}

/**
 * `_compute_display_name` (:16-44): with the remaining-hours context the line
 * name gets the remaining time appended, in hours or days, optionally between
 * dashes for the formatted display name.
 */
export function computeSaleLineDisplayName(input: SaleLineDisplayNameInput): string {
  if (!input.withRemainingHoursContext || input.skipRemainingHoursContext) {
    return input.displayName;
  }
  if (!input.anyRemainingHoursAvailable) {
    return input.displayName;
  }
  let remainingTime = '';
  if (input.remainingHoursAvailable) {
    if (input.encodingUom === 'hour') {
      remainingTime = ` (${formatPortalHours(input.remainingHours)})`;
    } else if (input.encodingUom === 'day') {
      if (!input.projectTimeUom || !input.encodingUomRef) {
        throw new Error('projectTimeUom and encodingUomRef are required for the day encoding');
      }
      const remainingDays = computeQuantity(
        input.projectTimeUom,
        input.remainingHours,
        input.encodingUomRef,
        { round: false },
      );
      remainingTime = ` (${remainingDays.toFixed(2)} days remaining)`;
    }
  }
  return input.formattedDisplayNameContext
    ? `${input.displayName} --${remainingTime}--`
    : `${input.displayName}${remainingTime}`;
}

/**
 * `_convert_qty_company_hours` (:131-144): the ordered quantity in the
 * company time unit, HALF-UP at Product Unit precision; 0 when the sold unit
 * is unrelated to time. Units sold as units count as hours.
 */
export function convertQtyCompanyHours(values: {
  readonly productUomQty: number;
  readonly productUom: TimesheetUom;
  readonly companyTimeUom: TimesheetUom;
  readonly hourUom: TimesheetUom;
  readonly unitUom: TimesheetUom;
  readonly digits: number;
}): number {
  const productUom =
    values.productUom.id === values.unitUom.id ? values.hourUom : values.productUom;
  if (!sharesUomReference(productUom, values.companyTimeUom)) return 0;
  if (productUom.id !== values.companyTimeUom.id) {
    return computeQuantity(productUom, values.productUomQty, values.companyTimeUom, {
      digits: values.digits,
      roundingMethod: 'HALF-UP',
    });
  }
  return values.productUomQty;
}

export interface AllocatedHoursOrderLine {
  readonly isService: boolean;
  readonly serviceTracking: string | null;
  readonly projectTemplateId: bigint | null;
  readonly productUom: TimesheetUom;
  readonly productUomQty: number;
}

export interface ProjectAllocatedHours {
  readonly allocatedHours: number;
  readonly allowTimesheets: true;
  /** True when the hours came from the project template and no sum ran. */
  readonly fromTemplate: boolean;
}

/**
 * `_timesheet_create_project` (:146-191): the project template's allocated
 * hours win; otherwise every order line of the same template sold in a time
 * unit contributes its quantity converted to the project time unit.
 */
export function computeProjectAllocatedHours(values: {
  readonly templateAllocatedHours: number;
  readonly projectTemplateId: bigint | null;
  readonly projectUom: TimesheetUom;
  readonly hourUom: TimesheetUom;
  readonly unitUom: TimesheetUom;
  readonly orderLines: readonly AllocatedHoursOrderLine[];
}): ProjectAllocatedHours {
  if (values.templateAllocatedHours) {
    return {
      allocatedHours: values.templateAllocatedHours,
      allowTimesheets: true,
      fromTemplate: true,
    };
  }
  if (values.projectUom.factor === 0) {
    throw new Error('float division by zero: project time unit factor is zero');
  }
  const factorPerId = new Map<bigint, number>();
  for (const line of values.orderLines) {
    if (sharesUomReference(line.productUom, values.projectUom)) {
      factorPerId.set(line.productUom.id, line.productUom.factor);
    }
  }
  factorPerId.set(values.unitUom.id, values.hourUom.factor);
  let allocatedHours = 0;
  for (const line of values.orderLines) {
    if (
      line.isService &&
      (line.serviceTracking === 'task_in_project' || line.serviceTracking === 'project_only') &&
      line.projectTemplateId === values.projectTemplateId
    ) {
      const factor = factorPerId.get(line.productUom.id);
      if (factor !== undefined) {
        allocatedHours += line.productUomQty * (factor / values.projectUom.factor);
      }
    }
  }
  return { allocatedHours, allowTimesheets: true, fromTemplate: false };
}

/**
 * The timesheet domain of `_recompute_qty_to_invoice` (:213-226): unbilled
 * timesheets, or the timesheets of credited invoices, restricted to a period.
 */
export function getTimesheetQtyToInvoiceDomain(values: {
  readonly baseDomain: Domain;
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly refundAccountMoveIds: readonly bigint[];
}): Domain {
  let unbilled: Domain = or(
    [['reinvoice_move_id', '=', false]],
    and(
      [['reinvoice_move_id.state', '=', 'cancel']],
      [['reinvoice_move_id.payment_state', '!=', 'invoicing_legacy']],
    ),
  );
  if (values.refundAccountMoveIds.length > 0) {
    const credited = and(
      [['reinvoice_move_id.state', '=', 'posted']],
      [['reinvoice_move_id', 'in', [...values.refundAccountMoveIds]]],
    );
    unbilled = or(unbilled, credited);
  }
  const periods: Domain[] = [];
  if (values.startDate !== null) periods.push([['date', '>=', values.startDate]]);
  if (values.endDate !== null) periods.push([['date', '<=', values.endDate]]);
  return and(values.baseDomain, unbilled, ...periods);
}

export interface QtyToInvoicePlan {
  readonly shouldWrite: boolean;
  readonly qtyToInvoice: number;
}

/**
 * `_recompute_qty_to_invoice` (:227-245): a line with a credit note bills at
 * most `qty_delivered - qty_invoiced`; other lines bill the mapped quantity.
 * A zero quantity is written only in a period (to keep the invoice status).
 */
export function planQtyToInvoice(values: {
  readonly hasCreditNote: boolean;
  readonly mappedQty: number;
  readonly qtyDelivered: number;
  readonly qtyInvoiced: number;
  readonly hasPeriod: boolean;
}): QtyToInvoicePlan {
  const qtyToInvoice = values.hasCreditNote
    ? Math.max(0, Math.min(values.mappedQty, values.qtyDelivered - values.qtyInvoiced))
    : values.mappedQty;
  if (qtyToInvoice !== 0) {
    return { shouldWrite: true, qtyToInvoice };
  }
  return { shouldWrite: values.hasPeriod, qtyToInvoice };
}

/** `_get_product_service_policy` (:247-249): the base policies plus delivered timesheets. */
export function getProductServicePolicy(base: readonly string[]): string[] {
  return [...base, 'delivered_timesheet'];
}

/** `_is_line_reinvoicable` (:251-260): a timesheet service skips the expense check. */
export function isLineReinvoicable(values: {
  readonly serviceType: string | null;
  readonly isExpense: boolean;
  readonly invoicePolicy: string | null;
  readonly baseReinvoicable: boolean;
}): boolean {
  if (values.serviceType === 'timesheet') {
    return !values.isExpense && values.invoicePolicy === 'delivery';
  }
  return values.baseReinvoicable;
}

/** `_get_delivered_quantity_by_analytic` aggregation: base plus mapped extra quantities. */
export function aggregateDeliveredQuantities(values: {
  readonly base: ReadonlyMap<bigint, number>;
  readonly mapping: ReadonlyMap<bigint, number>;
}): ReadonlyMap<bigint, number> {
  const result = new Map(values.base);
  for (const [lineId, qty] of values.mapping) {
    result.set(lineId, (result.get(lineId) ?? 0) + qty);
  }
  return result;
}

/**
 * `sale.advance.payment.inv._compute_invoicing_timesheet_enabled`
 * (wizard/sale_make_invoice_advance.py:20-31): a line to invoice whose product
 * is delivered on timesheets enables the timesheet period fields.
 */
export function computeInvoicingTimesheetEnabled(
  lines: readonly { readonly invoiceStatus: string; readonly isDeliveredTimesheet: boolean }[],
): boolean {
  return lines.some((line) => line.invoiceStatus === 'to invoice' && line.isDeliveredTimesheet);
}

/**
 * `sale.advance.payment.inv._create_invoices`
 * (wizard/sale_make_invoice_advance.py:33-52): only a delivered invoice of a
 * timesheet-enabled wizard recomputes the quantities over the period.
 */
export function shouldRecomputeTimesheetQtyToInvoice(values: {
  readonly advancePaymentMethod: string;
  readonly invoicingTimesheetEnabled: boolean;
}): boolean {
  return values.advancePaymentMethod === 'delivered' && values.invoicingTimesheetEnabled;
}
